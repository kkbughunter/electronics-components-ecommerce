package com.astraval.ecommercebackend.modules.innovation;

import java.net.URI;
import java.util.*;
import com.astraval.ecommercebackend.common.exception.BadRequestException;

/** Versioned editorial content. No executable HTML, stored prices or arbitrary embeds. */
public record InnovationContent(Integer schemaVersion, String title, String summary,
        String coverImageId, String coverAlt, String heroImageId, String heroAlt,
        String makerName, String makerBio, String makerImageId, String makerUrl,
        Boolean permissionConfirmed, List<String> topics, Integer featuredOrder, List<Section> sections, String themeColor) {
    public record Section(String type, String heading, String body, String imageId, String alt,
            String placement, String fit, String focal, String videoUrl, List<Item> items) {}
    public record Item(String title, String body, Long productId, Integer quantity, String imageId, String alt) {}
    public List<Section> blocks(){return sections==null?List.of():sections;}
    public Set<String> imageIds(){
        Set<String> ids=new TreeSet<>();
        for(String id:Arrays.asList(coverImageId,heroImageId,makerImageId)) if(id!=null&&!id.isBlank()) ids.add(id);
        for(Section s:blocks()) if(s!=null&&s.imageId()!=null&&!s.imageId().isBlank()) ids.add(s.imageId());
        for(Section s:blocks()) if(s!=null&&s.items()!=null) for(Item i:s.items()) if(i!=null&&i.imageId()!=null&&!i.imageId().isBlank())ids.add(i.imageId());
        return ids;
    }
    public Set<Long> componentIds(){
        Set<Long> ids=new TreeSet<>();
        for(Section s:blocks()) if("components".equals(s.type())&&s.items()!=null) for(Item i:s.items()) if(i.productId()!=null) ids.add(i.productId());
        return ids;
    }
    public void validate(boolean publishing){
        if(!Objects.equals(schemaVersion,1)) fail("Unsupported content version");
        if(themeColor!=null&&!themeColor.matches("#[0-9a-fA-F]{6}")) fail("Theme color must be a six-digit hex code such as #245e57");
        text(title,200,"Title",publishing);text(summary,600,"Summary",publishing);
        text(makerName,120,"Maker name",publishing);text(makerBio,5000,"Maker biography",false);
        text(coverAlt,300,"Cover description",publishing);text(heroAlt,300,"Hero description",publishing);
        for(String id:imageIds()) if(id.length()>36) fail("Invalid image identifier");
        if(publishing&&(blank(coverImageId)||blank(heroImageId)||!Boolean.TRUE.equals(permissionConfirmed))) fail("Cover, hero image and creator permission are required to publish");
        if(!blank(makerUrl)) safeUrl(makerUrl,false);
        if(featuredOrder!=null&&(featuredOrder<0||featuredOrder>9999)) fail("Featured order must be between 0 and 9999");
        if(topics!=null){if(topics.size()>8) fail("Use at most 8 topics");for(String t:topics)text(t,40,"Topic",true);}
        if(blocks().size()>40)fail("Use at most 40 story sections");
        for(Section s:blocks()){
            if(s==null||s.type()==null||!Set.of("wide-image","image-text","text","features","video","specifications","components").contains(s.type()))fail("Unknown section type");
            text(s.heading(),200,"Section heading",false);text(s.body(),10000,"Section text",false);text(s.alt(),300,"Image description",false);
            if(s.placement()!=null&&!Set.of("left","right").contains(s.placement()))fail("Invalid image placement");
            if(s.fit()!=null&&!Set.of("contain","cover").contains(s.fit()))fail("Invalid image fit");
            if(s.focal()!=null&&!Set.of("center","top","bottom","left","right").contains(s.focal()))fail("Invalid image position");
            if(!blank(s.videoUrl()))safeUrl(s.videoUrl(),true);
            List<Item> items=s.items()==null?List.of():s.items();
            if(items.size()>30)fail("Use at most 30 rows per section");
            for(Item i:items){if(i==null)fail("Invalid section row");text(i.title(),200,"Row title",false);text(i.body(),2000,"Row text",false);text(i.alt(),300,"Feature image description",publishing&&!blank(i.imageId()));if(i.productId()!=null&&i.productId()<1)fail("Invalid component");if(i.quantity()!=null&&(i.quantity()<1||i.quantity()>9999))fail("Invalid component quantity");}
            if(publishing){
                if(Set.of("wide-image","image-text").contains(s.type())){text(s.imageId(),36,"Section image",true);text(s.alt(),300,"Image description",true);}
                if(Set.of("text","image-text").contains(s.type()))text(s.body(),10000,"Section text",true);
                if("video".equals(s.type())){text(s.videoUrl(),2000,"Video URL",true);text(s.heading(),200,"Video title",true);}
                if(Set.of("features","specifications","components").contains(s.type())&&items.isEmpty())fail("Add rows or remove the empty section");
                for(Item i:items)if("components".equals(s.type())){if(i.productId()==null||i.quantity()==null)fail("Components need a product and quantity");}else{text(i.title(),200,"Row title",true);text(i.body(),2000,"Row text",true);}
            }
        }
    }
    public static void safeUrl(String value,boolean video){
        text(value,2000,"URL",true);
        try{
            URI uri=URI.create(value);String host=uri.getHost();
            if(!"https".equalsIgnoreCase(uri.getScheme())||host==null||uri.getUserInfo()!=null||uri.getPort()!=-1)fail("Use a valid HTTPS link");
            host=host.toLowerCase(Locale.ROOT);
            if(video){
                boolean youtube=(Set.of("www.youtube.com","youtube.com","youtu.be").contains(host)) &&
                    ((host.equals("youtu.be")&&uri.getPath().matches("/[A-Za-z0-9_-]{11}")) ||
                    (uri.getPath().equals("/watch")&&uri.getQuery()!=null&&Arrays.stream(uri.getQuery().split("&")).anyMatch(q->q.matches("v=[A-Za-z0-9_-]{11}"))) || uri.getPath().matches("/(embed|shorts)/[A-Za-z0-9_-]{11}"));
                boolean vimeo=Set.of("vimeo.com","www.vimeo.com").contains(host)&&uri.getPath().matches("/[0-9]{1,15}");
                if(!youtube&&!vimeo)fail("Use a YouTube video or Vimeo video link");
            }
        }catch(IllegalArgumentException e){fail("Invalid URL");}
    }
    private static boolean blank(String s){return s==null||s.isBlank();}
    private static void text(String s,int max,String label,boolean required){if(required&&blank(s))fail(label+" is required");if(s!=null&&(s.length()>max||s.contains("<")||s.contains(">")))fail(label+" is too long or contains HTML");}
    private static void fail(String message){throw new BadRequestException(message);}
}
