package com.astraval.ecommercebackend.modules.backoffice;
import java.io.*;
import java.math.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.*;

@Service
public class InvoicePdfRenderer {
    public void validateLiveText(InvoiceService.Snapshot bill) {
        // Reject unsupported identity text before committing a live invoice rather than
        // silently replacing a registered name/address with question marks in the PDF.
        try(var document=new PDDocument();var stream=getClass().getResourceAsStream("/fonts/NotoSans-Regular.ttf")) {
            var font=PDType0Font.load(document,stream);
            var values=new ArrayList<String>(Arrays.asList(bill.seller().name(),bill.seller().address(),bill.seller().gstin(),
                bill.seller().phone(),bill.seller().email(),bill.seller().declaration(),bill.buyerName(),bill.buyerAddress(),
                bill.buyerGstin(),bill.deliveryAddress()));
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
    public byte[] render(InvoiceService.Snapshot bill) {
        try(var document=new PDDocument();var fontStream=getClass().getResourceAsStream("/fonts/NotoSans-Regular.ttf");var bytes=new ByteArrayOutputStream()) {
            var writer=new Writer(document,PDType0Font.load(document,fontStream),bill);
            writer.start();writer.parties();writer.headers();
            int serial=1;
            for(var item:bill.quote().lines()) writer.row(new String[]{""+serial++,item.name(),value(item.hsn()),""+item.quantity(),amount(item.unitPrice()),item.unit(),amount(item.taxable())},true);
            writer.row(new String[]{"","Taxable value","","","","",amount(bill.quote().taxable())},false);
            if(bill.quote().discount().signum()>0)writer.note("Discount included above: INR "+amount(bill.quote().discount()));
            writer.tax("CGST",bill.quote().cgst());writer.tax("SGST",bill.quote().sgst());writer.tax("UTGST",bill.quote().utgst());writer.tax("IGST",bill.quote().igst());
            if("ESTIMATED".equals(bill.quote().jurisdiction()))writer.tax("GST estimate",bill.quote().tax());
            writer.tax("Delivery charge (existing shipping policy)",bill.shipping());
            writer.row(new String[]{"","TOTAL","","","INR","",amount(bill.total())},false);
            writer.note("Amount in words: INR "+words(bill.total()));
            writer.note("HSN/SAC TAX SUMMARY");
            Map<String,BigDecimal[]> groups=new LinkedHashMap<>();
            for(var line:bill.quote().lines()) {
                var group=groups.computeIfAbsent(value(line.hsn())+" / "+line.gstRate()+"%",key->new BigDecimal[]{BigDecimal.ZERO,BigDecimal.ZERO,BigDecimal.ZERO,BigDecimal.ZERO,BigDecimal.ZERO});
                group[0]=group[0].add(line.taxable());group[1]=group[1].add(line.cgst());group[2]=group[2].add(line.sgst().add(line.utgst()));group[3]=group[3].add(line.igst());group[4]=group[4].add(line.tax());
            }
            for(var group:groups.entrySet())writer.note(group.getKey()+" | Taxable "+amount(group.getValue()[0])+" | CGST "+amount(group.getValue()[1])+" | SGST/UTGST "+amount(group.getValue()[2])+" | IGST "+amount(group.getValue()[3])+" | Tax "+amount(group.getValue()[4]));
            writer.note("Tax amount in words: INR "+words(bill.quote().tax()));
            writer.note("Declaration: "+value(bill.seller().declaration()));
            writer.note("For "+value(bill.seller().name())+"                                      Authorised signatory");
            writer.note("Computer-generated bill. Payment status at issue: "+bill.paymentStatus()+". E. & O.E.");
            writer.close();document.save(bytes);return bytes.toByteArray();
        }catch(IOException ex){throw new IllegalStateException("Unable to render bill PDF",ex);}
    }
    private static String value(String value){return value==null||value.isBlank()?"-":value;}
    private static String amount(BigDecimal value){return value==null?"0.00":value.setScale(2,RoundingMode.HALF_UP).toPlainString();}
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
    private static class Writer {
        private final PDDocument document;private final PDFont font;private final InvoiceService.Snapshot bill;
        private PDPageContentStream out;private float y;private int page;
        private final float[] widths={24,167,55,42,70,38,135};
        Writer(PDDocument document,PDFont font,InvoiceService.Snapshot bill){this.document=document;this.font=font;this.bill=bill;}
        void start()throws IOException {
            if(out!=null)close();var sheet=new PDPage(PDRectangle.A4);document.addPage(sheet);out=new PDPageContentStream(document,sheet);y=805;page++;
            text(32,y,bill.development()?"DEVELOPMENT BILL - NOT A TAX INVOICE":bill.seller().gstin()==null||bill.seller().gstin().isBlank()?"BILL OF SUPPLY":"TAX INVOICE",12);
            y-=22;text(32,y,"Invoice "+bill.number()+"    Date "+bill.date()+"    Page "+page,9);y-=18;
        }
        void parties()throws IOException {
            String seller="SELLER: "+value(bill.seller().name())+"\n"+value(bill.seller().address())+"\nGSTIN: "+value(bill.seller().gstin())+"   State: "+value(bill.seller().state())+"\nPhone: "+value(bill.seller().phone());
            String metadata="Invoice: "+bill.number()+"\nDate: "+bill.date()+"\nOrder: "+bill.orderNumber()+"\nPayment at issue: "+bill.paymentStatus();
            panelPair(seller,metadata);
            String buyer="BILL TO: "+value(bill.buyerName())+"\n"+value(bill.buyerAddress())+"\nGSTIN: "+value(bill.buyerGstin());
            String delivery="DELIVER TO: "+value(bill.deliveryAddress())+"\nPlace of supply: "+value(bill.placeOfSupply())+" - "+value(States.ALL.get(bill.placeOfSupply()));
            panelPair(buyer,delivery);y-=8;
        }
        void panelPair(String left,String right)throws IOException {
            var a=panelLines(left,307);var b=panelLines(right,208);int count=Math.max(a.size(),b.size());float height=count*12+14;
            if(y-height<45)start();out.addRect(32,y-height,315,height);out.addRect(347,y-height,216,height);out.stroke();
            for(int i=0;i<a.size();i++)text(36,y-14-i*12,a.get(i),8);
            for(int i=0;i<b.size();i++)text(351,y-14-i*12,b.get(i),8);
            y-=height;
        }
        List<String> panelLines(String text,float width)throws IOException {
            var result=new ArrayList<String>();for(String paragraph:text.split("\n"))result.addAll(wrap(paragraph,width,8));return result;
        }
        void headers()throws IOException {row(new String[]{"No.","Description of goods","HSN/SAC","Qty","Rate","Unit","Amount"},false);}
        void tax(String name,BigDecimal amount)throws IOException{if(amount!=null&&amount.signum()!=0)row(new String[]{"",name,"","","","",amount(amount)},false);}
        void row(String[] cells,boolean repeatHeader)throws IOException {
            List<List<String>> lines=new ArrayList<>();int count=1;
            // Scale the reference table to the A4 content area.
            float scale=(float)(531f/Arrays.stream(new double[]{24,167,55,42,70,38,135}).sum());
            for(int i=0;i<cells.length;i++){var wrapped=wrap(value(cells[i]),widths[i]*scale-8,8);lines.add(wrapped);count=Math.max(count,wrapped.size());}
            float height=count*12+8;
            if(y-height<45){start();if(repeatHeader)headers();}
            float x=32;
            for(int i=0;i<cells.length;i++){
                float width=widths[i]*scale;out.addRect(x,y-height,width,height);out.stroke();float lineY=y-13;
                for(String line:lines.get(i)){text(x+4,lineY,line,8);lineY-=12;}x+=width;
            }
            y-=height;
        }
        void note(String text)throws IOException {
            for(String line:wrap(value(text),523,9)){if(y<55)start();text(36,y-13,line,9);y-=15;}
            y-=3;
        }
        List<String> wrap(String value,float width,int size)throws IOException {
            List<String> result=new ArrayList<>();String line="";
            for(String word:clean(value).replace('\n',' ').replace('\r',' ').split(" ")) {
                String next=line.isEmpty()?word:line+" "+word;
                if(font.getStringWidth(next)/1000*size<=width){line=next;continue;}
                if(!line.isEmpty())result.add(line);line="";
                for(int cp:word.codePoints().toArray()) {String character=new String(Character.toChars(cp));if(font.getStringWidth(line+character)/1000*size>width){result.add(line);line="";}line+=character;}
            }
            if(!line.isEmpty())result.add(line);if(result.isEmpty())result.add("");return result;
        }
        String clean(String value) {
            var result=new StringBuilder();value.codePoints().forEach(cp->{String ch=new String(Character.toChars(cp));try{font.encode(ch);result.append(ch);}catch(Exception ex){result.append(cp==10||cp==13?' ':'?');}});return result.toString();
        }
        void text(float x,float y,String value,int size)throws IOException{out.beginText();out.setFont(font,size);out.newLineAtOffset(x,y);out.showText(clean(value));out.endText();}
        void close()throws IOException{out.close();}
    }
}
