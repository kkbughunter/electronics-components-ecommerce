package com.astraval.ecommercebackend.modules.backoffice.billing;
import com.astraval.ecommercebackend.modules.backoffice.company.States;
import java.io.*;
import java.math.*;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;
import org.springframework.stereotype.Service;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.*;
import org.apache.pdfbox.pdmodel.graphics.state.RenderingMode;

/**
 * A4 GST bill in the familiar Tally layout: one continuous frame holding the shop and invoice details,
 * the bill-to and ship-to parties, an item table with narrow HSN/SAC and GST columns, the amount in words,
 * an HSN-wise tax summary showing only the tax heads that apply, and the declaration.
 */
@Service
public class InvoicePdfRenderer {
    /**
     * Details read from the order when the bill is printed rather than stored with it: the courier is assigned after
     * the bill is issued. paidVia / paymentId describe a completed online payment (e.g. "Razorpay", "pay_..."),
     * printed for reference only; gateway fees are the shop's own cost and never appear on the bill.
     */
    public record PrintDetails(String courier,String awbNumber,String paidVia,String paymentId) {
        public static PrintDetails none(){return new PrintDetails(null,null,null,null);}
    }

    public void validateLiveText(InvoiceService.Snapshot bill) {
        // Reject unsupported identity text before committing a live invoice rather than
        // silently replacing a registered name/address with question marks in the PDF.
        try(var document=new PDDocument();var stream=getClass().getResourceAsStream("/fonts/NotoSans-Regular.ttf")) {
            var font=PDType0Font.load(document,stream);
            var values=new ArrayList<String>(Arrays.asList(bill.seller().name(),bill.seller().address(),bill.seller().gstin(),
                bill.seller().phone(),bill.seller().email(),bill.seller().declaration(),bill.buyerName(),bill.buyerAddress(),
                bill.buyerGstin(),bill.deliveryAddress(),bill.buyerPhone(),bill.buyerEmail(),bill.shipToName(),bill.shipToPhone()));
            for(var line:bill.quote().lines()){values.add(line.name());values.add(line.unit());values.add(line.hsn());}
            for(String value:values) {
                if(value==null)continue;
                for(int cp:value.codePoints().toArray()) {
                    if(cp=='\n'||cp=='\r')continue;
                    try {font.encode(new String(Character.toChars(cp)));}
                    catch(IllegalArgumentException ex) {throw new com.astraval.ecommercebackend.common.exception.BadRequestException(
                        "Invoice contains characters unsupported by the bill font (U+"+Integer.toHexString(cp).toUpperCase()+"). Use supported Latin-script billing details before issuing a live bill.");}
                }
            }
        }catch(IOException ex){throw new IllegalStateException("Unable to validate bill font",ex);}
    }

    public byte[] render(InvoiceService.Snapshot bill){return render(bill,null);}

    public byte[] render(InvoiceService.Snapshot bill,PrintDetails details) {
        try(var document=new PDDocument();var fontStream=getClass().getResourceAsStream("/fonts/NotoSans-Regular.ttf");var bytes=new ByteArrayOutputStream()) {
            var writer=new Writer(document,PDType0Font.load(document,fontStream),bill,details==null?PrintDetails.none():details);
            writer.start();writer.header();writer.parties();writer.items();writer.amountWords();writer.taxSummary();writer.footer();
            writer.close();writer.pageNumbers();
            document.save(bytes);return bytes.toByteArray();
        }catch(IOException ex){throw new IllegalStateException("Unable to render bill PDF",ex);}
    }

    private static String value(String value){return value==null||value.isBlank()?"-":value.trim();}
    private static boolean blank(String value){return value==null||value.isBlank();}
    private static String amount(BigDecimal value){return value==null?"0.00":value.setScale(2,RoundingMode.HALF_UP).toPlainString();}
    private static String percent(BigDecimal rate){return rate==null?"":rate.stripTrailingZeros().toPlainString()+"%";}
    static String words(BigDecimal amount) {
        BigDecimal value=amount.setScale(2,RoundingMode.HALF_UP);
        long whole=value.longValue();int paise=value.remainder(BigDecimal.ONE).movePointRight(2).intValue();
        return number(whole)+(paise>0?" and "+number(paise)+" Paise":"")+" Only";
    }
    private static String number(long n) {
        String[] small={"Zero","One","Two","Three","Four","Five","Six","Seven","Eight","Nine","Ten","Eleven","Twelve","Thirteen","Fourteen","Fifteen","Sixteen","Seventeen","Eighteen","Nineteen"};
        String[] tens={"","","Twenty","Thirty","Forty","Fifty","Sixty","Seventy","Eighty","Ninety"};
        if(n<20)return small[(int)n];if(n<100)return tens[(int)n/10]+(n%10==0?"":" "+number(n%10));
        long[] divisors={10000000,100000,1000,100};String[] units={" Crore"," Lakh"," Thousand"," Hundred"};
        for(int i=0;i<divisors.length;i++)if(n>=divisors[i])return number(n/divisors[i])+units[i]+(n%divisors[i]==0?"":" "+number(n%divisors[i]));
        return "";
    }
    private static String date(String iso) {
        try{return LocalDate.parse(iso).format(DateTimeFormatter.ofPattern("dd-MMM-yyyy",Locale.ENGLISH));}catch(Exception ex){return value(iso);}
    }
    private static String status(String status) {
        if(blank(status))return "-";String text=status.trim().replace('_',' ').toLowerCase(Locale.ROOT);
        return Character.toUpperCase(text.charAt(0))+text.substring(1);
    }
    private static String state(String code){return blank(code)?"-":value(States.ALL.get(code))+", Code: "+code;}

    private static class Writer {
        private static final float LEFT=32,RIGHT=563,WIDTH=RIGHT-LEFT,TOP=812,BOTTOM=40,PAD=5,LINE=0.6f,MUTED=0.38f,FILL=0.92f;
        private static final int L=0,C=1,R=2;
        // Item table: Sl | Description | HSN/SAC | GST | Quantity | Rate | per | Amount (531pt wide).
        private static final float[] ITEM_COLS={20,201,48,36,52,58,30,86};
        private static final String[] ITEM_HEAD={"Sl","Description of goods","HSN/SAC","GST","Quantity","Rate","per","Amount"};
        private static final int[] ITEM_ALIGN={C,L,C,C,R,R,C,R};
        private static final int[] TOTAL_ALIGN={C,R,C,C,R,R,C,R};

        private final PDDocument document;private final PDFont font;private final InvoiceService.Snapshot bill;private final PrintDetails dispatch;
        private final String currency;
        private PDPageContentStream out;private float y;private int page;

        Writer(PDDocument document,PDFont font,InvoiceService.Snapshot bill,PrintDetails dispatch) {
            this.document=document;this.font=font;this.bill=bill;this.dispatch=dispatch;
            currency=encodable("\u20B9")?"\u20B9 ":"INR ";
        }

        /** One wrapped line of a text block. */
        private record Ln(String text,float size,boolean bold,boolean muted) {float lead(){return size*1.3f;}}

        void start()throws IOException {
            if(out!=null)out.close();
            var sheet=new PDPage(PDRectangle.A4);document.addPage(sheet);out=new PDPageContentStream(document,sheet);out.setLineWidth(LINE);
            y=TOP;page++;
            String title=bill.development()?"DEVELOPMENT BILL - NOT A TAX INVOICE":blank(bill.seller().gstin())?"Bill of Supply":"Tax Invoice";
            centered(LEFT,RIGHT,y-12,title,12,true,false);y-=19;
            if(page>1){right(LEFT,RIGHT,y-2,"Invoice No. "+bill.number()+" (continued)",7,false,true);y-=8;}
        }

        /** Shop details on the left, invoice and dispatch details in a grid on the right. */
        void header()throws IOException {
            var seller=bill.seller();float split=LEFT+300,leftWidth=300-2*PAD;
            List<Ln> shop=new ArrayList<>();
            add(shop,seller.name(),11.5f,true,false,leftWidth);
            add(shop,seller.address(),8,false,false,leftWidth);
            contact(shop,seller.phone(),seller.email(),leftWidth);
            if(!blank(seller.gstin()))add(shop,"GSTIN/UIN: "+seller.gstin().trim(),8,false,false,leftWidth);
            if(!blank(seller.state()))add(shop,"State Name: "+state(seller.state()),8,false,false,leftWidth);
            boolean online=!blank(dispatch.paidVia());
            List<String[]> cells=new ArrayList<>(List.of(new String[]{"Invoice No.",bill.number()},new String[]{"Dated",date(bill.date())},
                new String[]{"Buyer's Order No.",value(bill.orderNumber())},
                new String[]{"Mode/Terms of Payment",online?"Online · "+dispatch.paidVia().trim():status(bill.paymentStatus())}));
            if(online){cells.add(new String[]{"Payment status",status(bill.paymentStatus())});cells.add(new String[]{"Payment ID",value(dispatch.paymentId())});}
            cells.add(new String[]{"Dispatched through",value(dispatch.courier())});cells.add(new String[]{"AWB / Tracking No.",value(dispatch.awbNumber())});
            int rows=cells.size()/2;
            float height=Math.max(height(shop),24*rows),cellHeight=height/rows,cellWidth=(RIGHT-split)/2;
            ensure(height);
            out.addRect(LEFT,y-height,WIDTH,height);
            vertical(split,y,y-height);vertical(split+cellWidth,y,y-height);
            for(int row=1;row<rows;row++)horizontal(split,RIGHT,y-row*cellHeight);out.stroke();
            draw(shop,LEFT+PAD,y);
            for(int i=0;i<cells.size();i++) {
                float x=split+(i%2)*cellWidth+4,top=y-(i/2)*cellHeight;
                text(x,top-9,cells.get(i)[0],6.5f,false,true);
                text(x,top-20,fit(cells.get(i)[1],cellWidth-8,8.5f),8.5f,true,false);
            }
            y-=height;
        }

        /** Buyer (bill to) and consignee (ship to), each with name, address and contact details. */
        void parties()throws IOException {
            float half=WIDTH/2,width=half-2*PAD;
            List<Ln> buyer=new ArrayList<>(),consignee=new ArrayList<>();
            add(buyer,"Buyer (Bill to)",6.5f,false,true,width);
            add(buyer,value(bill.buyerName()),9,true,false,width);
            add(buyer,bill.buyerAddress(),8,false,false,width);
            contact(buyer,bill.buyerPhone(),bill.buyerEmail(),width);
            if(!blank(bill.buyerGstin()))add(buyer,"GSTIN/UIN: "+bill.buyerGstin().trim(),8,false,false,width);
            add(consignee,"Consignee (Ship to)",6.5f,false,true,width);
            add(consignee,value(blank(bill.shipToName())?bill.buyerName():bill.shipToName()),9,true,false,width);
            add(consignee,blank(bill.deliveryAddress())?bill.buyerAddress():bill.deliveryAddress(),8,false,false,width);
            String phone=blank(bill.shipToPhone())?bill.buyerPhone():bill.shipToPhone();
            if(!blank(phone))add(consignee,"Phone: "+phone.trim(),8,false,false,width);
            add(consignee,"Place of Supply: "+state(bill.placeOfSupply()),8,false,false,width);
            float height=Math.max(height(buyer),height(consignee));
            ensure(height);
            out.addRect(LEFT,y-height,WIDTH,height);vertical(LEFT+half,y,y-height);out.stroke();
            draw(buyer,LEFT+PAD,y);draw(consignee,LEFT+half+PAD,y);
            y-=height;
        }

        void items()throws IOException {
            itemHeader();
            int serial=1;boolean gst=!blank(bill.seller().gstin());
            for(var item:bill.quote().lines())
                itemRow(new String[]{""+serial++,item.name(),value(item.hsn()),gst?percent(item.gstRate()):"",""+item.quantity(),amount(item.unitPrice()),blank(item.unit())?"":item.unit(),amount(item.taxable())},ITEM_ALIGN,8,false);
            var quote=bill.quote();
            itemRow(new String[]{"","","","","","","",""},ITEM_ALIGN,4,false);
            subtotalRule();
            itemRow(new String[]{"","Taxable value","","","","","",amount(quote.taxable())},TOTAL_ALIGN,8,false);
            if(quote.discount()!=null&&quote.discount().signum()>0)
                itemRow(new String[]{"","(Discount of "+amount(quote.discount())+" included above)","","","","","",""},TOTAL_ALIGN,7,false);
            taxRow("CGST",quote.cgst());taxRow("SGST",quote.sgst());taxRow("UTGST",quote.utgst());taxRow("IGST",quote.igst());
            if("ESTIMATED".equals(quote.jurisdiction()))taxRow("GST (estimate)",quote.tax());
            taxRow("Delivery charges",bill.shipping());
            int quantity=quote.lines().stream().mapToInt(TaxService.Line::quantity).sum();
            var units=quote.lines().stream().map(TaxService.Line::unit).filter(unit->!blank(unit)).distinct().toList();
            String totalQuantity=quantity+(units.size()==1&&quote.lines().stream().noneMatch(l->blank(l.unit()))?" "+units.get(0):"");
            float height=rowHeight(new String[]{"","Total","","",totalQuantity,"","",currency+amount(bill.total())},8.5f);
            if(y-height<BOTTOM)breakTable();
            horizontal(LEFT,RIGHT,y);out.stroke();
            itemRow(new String[]{"","Total","","",totalQuantity,"","",currency+amount(bill.total())},TOTAL_ALIGN,8.5f,true);
            horizontal(LEFT,RIGHT,y);out.stroke();
        }
        void taxRow(String name,BigDecimal value)throws IOException {
            if(value!=null&&value.signum()!=0)itemRow(new String[]{"",name,"","","","","",amount(value)},TOTAL_ALIGN,8,false);
        }
        void itemHeader()throws IOException {
            float height=16;
            fill(LEFT,y-height,WIDTH,height);
            out.addRect(LEFT,y-height,WIDTH,height);columns(ITEM_COLS,y,y-height);out.stroke();
            float x=LEFT;
            for(int i=0;i<ITEM_COLS.length;i++){centered(x,x+ITEM_COLS[i],y-10.5f,ITEM_HEAD[i],7.5f,true,false);x+=ITEM_COLS[i];}
            y-=height;
        }
        /** A row of the item table: column rules only, so items stay compact; wraps long descriptions. */
        void itemRow(String[] cells,int[] align,float size,boolean bold)throws IOException {
            float height=rowHeight(cells,size);
            if(y-height<BOTTOM)breakTable();
            vertical(LEFT,y,y-height);columns(ITEM_COLS,y,y-height);vertical(RIGHT,y,y-height);out.stroke();
            float x=LEFT;
            for(int i=0;i<cells.length;i++) {
                float lineY=y-3-size*0.78f;
                for(String line:wrap(cells[i],ITEM_COLS[i]-6,size)) {
                    if(align[i]==L)text(x+3,lineY,line,size,bold,false);
                    else if(align[i]==R)right(x,x+ITEM_COLS[i]-3,lineY,line,size,bold,false);
                    else centered(x,x+ITEM_COLS[i],lineY,line,size,bold,false);
                    lineY-=size*1.25f;
                }
                x+=ITEM_COLS[i];
            }
            y-=height;
        }
        float rowHeight(String[] cells,float size)throws IOException {
            int count=1;for(int i=0;i<cells.length;i++)count=Math.max(count,wrap(cells[i],ITEM_COLS[i]-6,size).size());
            return 3+size*0.78f+(count-1)*size*1.25f+size*0.3f+2.5f;
        }
        void subtotalRule()throws IOException {
            float x=RIGHT-ITEM_COLS[ITEM_COLS.length-1];horizontal(x+6,RIGHT-3,y);out.stroke();
        }
        /** Close the item table at the foot of a page and repeat its header on the next one. */
        void breakTable()throws IOException {
            horizontal(LEFT,RIGHT,y);out.stroke();
            right(LEFT,RIGHT,y-9,"continued on next page",6.5f,false,true);
            start();itemHeader();
        }

        void amountWords()throws IOException {
            var lines=wrap("INR "+words(bill.total()),WIDTH-8,9);float height=15+lines.size()*11.5f;
            ensure(height);
            out.addRect(LEFT,y-height,WIDTH,height);out.stroke();
            text(LEFT+4,y-9,"Amount Chargeable (in words)",6.5f,false,true);right(LEFT,RIGHT-4,y-9,"E. & O.E",6.5f,false,true);
            float lineY=y-21;for(String line:lines){text(LEFT+4,lineY,line,9,true,false);lineY-=11.5f;}
            y-=height;
        }

        /**
         * HSN-wise summary. Only the tax heads of this bill get columns: Central + State/UT for a sale within the
         * seller's state, Integrated for one outside it.
         */
        void taxSummary()throws IOException {
            var quote=bill.quote();
            if(quote.tax()==null||quote.tax().signum()==0)return;
            boolean split="CGST_SGST".equals(quote.jurisdiction())||"CGST_UTGST".equals(quote.jurisdiction());
            Map<String,BigDecimal[]> groups=new LinkedHashMap<>();Map<String,TaxService.Line> first=new HashMap<>();
            for(var line:quote.lines()) {
                String key=value(line.hsn())+"|"+percent(line.gstRate());first.putIfAbsent(key,line);
                var group=groups.computeIfAbsent(key,k->new BigDecimal[]{BigDecimal.ZERO,BigDecimal.ZERO,BigDecimal.ZERO,BigDecimal.ZERO,BigDecimal.ZERO});
                group[0]=group[0].add(line.taxable());group[1]=group[1].add(line.cgst());group[2]=group[2].add(line.sgst().add(line.utgst()));group[3]=group[3].add(line.igst());group[4]=group[4].add(line.tax());
            }
            float[] cols=split?new float[]{120,95,45,75,45,75,76}:new float[]{150,120,60,100,101};
            String[] heads=split?new String[]{"Central Tax","State/UT Tax"}:new String[]{"IGST".equals(quote.jurisdiction())?"Integrated Tax":"GST (estimate)"};
            int[] align=split?new int[]{L,R,C,R,C,R,R}:new int[]{L,R,C,R,R};
            float rowHeight=11,headerHeight=20;
            ensure(headerHeight+rowHeight*Math.min(groups.size()+1,4));
            summaryHeader(cols,heads,headerHeight);
            BigDecimal[] total={BigDecimal.ZERO,BigDecimal.ZERO,BigDecimal.ZERO,BigDecimal.ZERO,BigDecimal.ZERO};
            for(var entry:groups.entrySet()) {
                if(y-rowHeight<BOTTOM){start();summaryHeader(cols,heads,headerHeight);}
                var v=entry.getValue();for(int i=0;i<total.length;i++)total[i]=total[i].add(v[i]);
                var line=first.get(entry.getKey());String hsn=value(line.hsn());
                String[] cells;
                if(split) {
                    String half=line.gstRate()==null?"":line.gstRate().divide(new BigDecimal("2"),2,RoundingMode.HALF_UP).stripTrailingZeros().toPlainString()+"%";
                    cells=new String[]{hsn,amount(v[0]),half,amount(v[1]),half,amount(v[2]),amount(v[4])};
                } else cells=new String[]{hsn,amount(v[0]),percent(line.gstRate()),amount(v[3].signum()!=0?v[3]:v[4]),amount(v[4])};
                summaryRow(cols,cells,align,rowHeight,false);
            }
            if(y-rowHeight-15<BOTTOM){start();summaryHeader(cols,heads,headerHeight);}
            String[] totals=split?new String[]{"Total",amount(total[0]),"",amount(total[1]),"",amount(total[2]),amount(total[4])}
                :new String[]{"Total",amount(total[0]),"",amount(total[3].signum()!=0?total[3]:total[4]),amount(total[4])};
            summaryRow(cols,totals,align,rowHeight,true);
            String label="Tax Amount (in words): ";float labelWidth=width(label,7);
            out.addRect(LEFT,y-15,WIDTH,15);out.stroke();
            text(LEFT+4,y-10.5f,label,7,false,true);
            text(LEFT+4+labelWidth,y-10.5f,fit("INR "+words(quote.tax()),WIDTH-8-labelWidth,8),8,true,false);
            y-=15;
        }
        /** HSN/SAC, Taxable Value and Total Tax Amount span both header rows; each tax head spans a Rate + Amount pair. */
        void summaryHeader(float[] cols,String[] heads,float height)throws IOException {
            float half=height/2,top=y,bottom=y-height;
            fill(LEFT,bottom,WIDTH,height);
            out.addRect(LEFT,bottom,WIDTH,height);
            float x=LEFT+cols[0];vertical(x,top,bottom);x+=cols[1];vertical(x,top,bottom);
            for(int column=2;column<2+heads.length*2;column+=2) {
                float span=cols[column]+cols[column+1];
                horizontal(x,x+span,top-half);vertical(x+cols[column],top-half,bottom);x+=span;vertical(x,top,bottom);
            }
            out.stroke();
            centered(LEFT,LEFT+cols[0],top-half-2.5f,"HSN/SAC",7,true,false);
            x=LEFT+cols[0];centered(x,x+cols[1],top-half-2.5f,"Taxable Value",7,true,false);x+=cols[1];
            for(int i=0,column=2;i<heads.length;i++,column+=2) {
                float span=cols[column]+cols[column+1];
                centered(x,x+span,top-7.5f,heads[i],7,true,false);
                centered(x,x+cols[column],top-half-7.5f,"Rate",6.5f,false,false);
                centered(x+cols[column],x+span,top-half-7.5f,"Amount",6.5f,false,false);
                x+=span;
            }
            centered(x,RIGHT,top-half-2.5f,"Total Tax Amount",7,true,false);
            y-=height;
        }
        void summaryRow(float[] cols,String[] cells,int[] align,float height,boolean bold)throws IOException {
            out.addRect(LEFT,y-height,WIDTH,height);columns(cols,y,y-height);out.stroke();
            float x=LEFT,lineY=y-height+3.3f;
            for(int i=0;i<cells.length;i++) {
                String cell=fit(cells[i],cols[i]-6,7);
                if(align[i]==L)text(x+3,lineY,cell,7,bold,false);
                else if(align[i]==R)right(x,x+cols[i]-3,lineY,cell,7,bold,false);
                else centered(x,x+cols[i],lineY,cell,7,bold,false);
                x+=cols[i];
            }
            y-=height;
        }

        void footer()throws IOException {
            float split=LEFT+300;
            List<Ln> declaration=new ArrayList<>();
            add(declaration,"Declaration",6.5f,false,true,300-2*PAD);
            // Printed as typed in the billing settings: each line break starts a new line, blank lines add space.
            String text=bill.seller().declaration()==null?"":bill.seller().declaration().strip();
            for(String paragraph:text.split("\\R",-1)) {
                if(paragraph.isBlank())declaration.add(new Ln("",7,false,false));
                else add(declaration,paragraph,7,false,false,300-2*PAD);
            }
            float height=Math.max(52,height(declaration));
            ensure(height+14);
            out.addRect(LEFT,y-height,WIDTH,height);vertical(split,y,y-height);out.stroke();
            draw(declaration,LEFT+PAD,y);
            right(split,RIGHT-PAD,y-12,fit("for "+value(bill.seller().name()),RIGHT-split-2*PAD,8),8,true,false);
            right(split,RIGHT-PAD,y-height+6,"Authorised Signatory",7,false,false);
            y-=height;
            centered(LEFT,RIGHT,y-10,"This is a Computer Generated Invoice",7,false,true);y-=14;
        }

        /** "Page i of n" at the foot of every page of a multi-page bill. */
        void pageNumbers()throws IOException {
            int total=document.getNumberOfPages();if(total<2)return;
            for(int i=0;i<total;i++) {
                try(var stream=new PDPageContentStream(document,document.getPage(i),PDPageContentStream.AppendMode.APPEND,true,true)) {
                    out=stream;right(LEFT,RIGHT,22,"Page "+(i+1)+" of "+total,7,false,true);
                }
            }
            out=null;
        }

        void ensure(float height)throws IOException {if(y-height<BOTTOM)start();}
        void add(List<Ln> block,String text,float size,boolean bold,boolean muted,float width)throws IOException {
            if(blank(text))return;
            for(String paragraph:text.split("\\R"))if(!paragraph.isBlank())for(String line:wrap(paragraph.trim(),width,size))block.add(new Ln(line,size,bold,muted));
        }
        /** Phone and e-mail on one line when they fit, otherwise one line each. */
        void contact(List<Ln> block,String phone,String email,float width)throws IOException {
            String p=blank(phone)?null:"Phone: "+phone.trim(),e=blank(email)?null:"E-mail: "+email.trim();
            if(p!=null&&e!=null&&width(p+"   |   "+e,8)<=width){add(block,p+"   |   "+e,8,false,false,width);return;}
            add(block,p,8,false,false,width);add(block,e,8,false,false,width);
        }
        float height(List<Ln> block){float height=2*PAD+2;for(var line:block)height+=line.lead();return height;}
        void draw(List<Ln> block,float x,float top)throws IOException {
            float cursor=top-PAD;
            for(var line:block){text(x,cursor-line.size()*0.95f,line.text(),line.size(),line.bold(),line.muted());cursor-=line.lead();}
        }
        void fill(float x,float y,float width,float height)throws IOException {
            out.setNonStrokingColor(FILL);out.addRect(x,y,width,height);out.fill();out.setNonStrokingColor(0f);
        }
        void columns(float[] cols,float top,float bottom)throws IOException {float x=LEFT;for(int i=0;i<cols.length-1;i++){x+=cols[i];vertical(x,top,bottom);}}
        void vertical(float x,float top,float bottom)throws IOException {out.moveTo(x,top);out.lineTo(x,bottom);}
        void horizontal(float from,float to,float atY)throws IOException {out.moveTo(from,atY);out.lineTo(to,atY);}

        List<String> wrap(String value,float width,float size)throws IOException {
            List<String> result=new ArrayList<>();String line="";
            for(String word:clean(value==null?"":value).replace('\n',' ').replace('\r',' ').split(" ")) {
                String next=line.isEmpty()?word:line+" "+word;
                if(font.getStringWidth(next)/1000*size<=width){line=next;continue;}
                if(!line.isEmpty())result.add(line);line="";
                for(int cp:word.codePoints().toArray()) {String character=new String(Character.toChars(cp));if(font.getStringWidth(line+character)/1000*size>width){result.add(line);line="";}line+=character;}
            }
            if(!line.isEmpty())result.add(line);if(result.isEmpty())result.add("");return result;
        }
        /** The text cut to one line of the given width, ending in an ellipsis when shortened. */
        String fit(String value,float width,float size)throws IOException {
            String text=clean(value==null?"":value);if(width(text,size)<=width)return text;
            while(!text.isEmpty()&&width(text+"...",size)>width)text=text.substring(0,text.length()-1);
            return text+"...";
        }
        float width(String value,float size)throws IOException {return font.getStringWidth(clean(value))/1000*size;}
        boolean encodable(String value){try{font.encode(value);return true;}catch(Exception ex){return false;}}
        String clean(String value) {
            var result=new StringBuilder();value.codePoints().forEach(cp->{String ch=new String(Character.toChars(cp));try{font.encode(ch);result.append(ch);}catch(Exception ex){result.append(cp==10||cp==13?' ':'?');}});return result.toString();
        }
        /** Bold is the regular face filled and stroked, as only one font file ships with the app. */
        void text(float x,float atY,String value,float size,boolean bold,boolean muted)throws IOException {
            if(value==null||value.isEmpty())return;
            out.saveGraphicsState();
            if(muted){out.setNonStrokingColor(MUTED);out.setStrokingColor(MUTED);}
            if(bold)out.setLineWidth(size*0.025f);
            out.beginText();out.setFont(font,size);if(bold)out.setRenderingMode(RenderingMode.FILL_STROKE);
            out.newLineAtOffset(x,atY);out.showText(clean(value));out.endText();
            out.restoreGraphicsState();
        }
        void centered(float left,float right,float atY,String value,float size,boolean bold,boolean muted)throws IOException {
            text(left+(right-left-width(value,size))/2,atY,value,size,bold,muted);
        }
        void right(float left,float right,float atY,String value,float size,boolean bold,boolean muted)throws IOException {
            text(Math.max(left,right-width(value,size)),atY,value,size,bold,muted);
        }
        void close()throws IOException{out.close();}
    }
}
