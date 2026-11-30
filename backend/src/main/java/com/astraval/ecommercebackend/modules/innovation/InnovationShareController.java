package com.astraval.ecommercebackend.modules.innovation;

import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.util.HtmlUtils;

/** Crawler-readable metadata; browser visitors continue to the public showcase. */
@RestController
public class InnovationShareController {
    private final InnovationService service;private final String frontend;
    public InnovationShareController(InnovationService service,@Value("${frontend.url}")String frontend){this.service=service;this.frontend=frontend.replaceAll("/+$","");}
    @SuppressWarnings("unchecked")
    @GetMapping(value="/api/innovation/{slug}/share",produces=MediaType.TEXT_HTML_VALUE)
    public ResponseEntity<String> share(@PathVariable String slug){
        Map<String,Object> project=service.detail(slug);
        Map<String,Object> content=(Map<String,Object>)project.get("content");
        Map<String,Map<String,Object>> media=(Map<String,Map<String,Object>>)project.get("media");
        Map<String,Object> cover=media.getOrDefault(content.get("coverImageId"),Map.of());
        String url=escape(frontend+"/innovation/"+slug),title=escape(content.get("title")),description=escape(content.get("summary")),image=escape(cover.get("largeUrl"));
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body("<!doctype html><html><head><meta charset=\"utf-8\"><title>"+title+"</title>"
            +"<meta property=\"og:type\" content=\"product\"><meta property=\"og:title\" content=\""+title+"\"><meta property=\"og:description\" content=\""+description+"\">"
            +"<meta property=\"og:url\" content=\""+url+"\"><meta property=\"og:image\" content=\""+image+"\"><meta name=\"twitter:card\" content=\"summary_large_image\">"
            +"<link rel=\"canonical\" href=\""+url+"\"><meta http-equiv=\"refresh\" content=\"0;url="+url+"\"></head><body><a href=\""+url+"\">Explore innovation</a></body></html>");
    }
    private String escape(Object value){return HtmlUtils.htmlEscape(value==null?"":value.toString());}
}
