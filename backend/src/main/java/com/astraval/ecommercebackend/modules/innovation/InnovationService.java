package com.astraval.ecommercebackend.modules.innovation;

import java.util.*;
import java.time.LocalDateTime;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.astraval.ecommercebackend.common.exception.*;
import com.astraval.ecommercebackend.common.util.SecurityUtil;
import com.astraval.ecommercebackend.modules.product.*;
import com.astraval.ecommercebackend.modules.upload.*;

@Service @Transactional(readOnly=true)
public class InnovationService {
    private final InnovationRepository projects;
    private final ProductRepository products;
    private final UploadRepository uploads;
    private final UploadService uploadService;
    private final InnovationMediaReferenceRepository refs;
    private final ObjectMapper json;
    private final SecurityUtil security;
    public InnovationService(InnovationRepository projects,ProductRepository products,UploadRepository uploads,UploadService uploadService,InnovationMediaReferenceRepository refs,ObjectMapper json,SecurityUtil security){
        this.projects=projects;this.products=products;this.uploads=uploads;this.uploadService=uploadService;this.refs=refs;this.json=json;this.security=security;
    }
    public record Input(Long productId,String slug,Long version,InnovationContent content){}
    public record Revision(Long version){}

    public Map<String,Object> list(int page,int size,String topic){
        if(page<0||size<1||size>48)throw new BadRequestException("Invalid page; size must be 1 to 48");
        var candidates=projects.findPublic();
        Set<String> topics=new TreeSet<>();
        candidates.forEach(p->{var c=decode(p.getPublishedContent());if(c.topics()!=null)topics.addAll(c.topics());});
        var filtered=candidates.stream().filter(p->topic==null||topic.isBlank()||(decode(p.getPublishedContent()).topics()!=null&&decode(p.getPublishedContent()).topics().contains(topic)))
            .sorted(Comparator.<InnovationProject,Integer>comparing(p->{Integer f=decode(p.getPublishedContent()).featuredOrder();return f==null?Integer.MAX_VALUE:f;}).thenComparing(InnovationProject::getId)).toList();
        int total=filtered.size();long start=(long)page*size;
        var rows=filtered.stream().skip(start).limit(size).map(p->view(p,false,false)).toList();
        return Map.of("items",rows,"page",page,"totalElements",total,"totalPages",(total+size-1)/size,"topics",topics);
    }
    public Map<String,Object> detail(String slug){return view(publicProject(projects.findBySlugAndPublishedTrue(slug)),false,false);}
    public Map<Long,String> links(){Map<Long,String> links=new LinkedHashMap<>();projects.findPublic().forEach(p->links.put(p.getProduct().getProductId(),p.getSlug()));return links;}
    public Map<String,Object> byProduct(Long productId){return view(publicProject(projects.findByProductProductIdAndPublishedTrue(productId)),false,false);}
    private InnovationProject publicProject(Optional<InnovationProject> candidate){return candidate.filter(p->Boolean.TRUE.equals(p.getProduct().getIsActive())).orElseThrow(()->new ResourceNotFoundException("Innovation not found"));}
    public List<Map<String,Object>> adminList(){return projects.findAdmin().stream().map(p->view(p,true,false)).toList();}
    public Map<String,Object> admin(Long id){return view(get(id),true,false);}
    public Map<String,Object> preview(Long id){return view(get(id),false,true);}
    public InnovationProject get(Long id){return projects.findById(id).orElseThrow(()->new ResourceNotFoundException("Innovation not found"));}

    @Transactional public Map<String,Object> save(Long id,Input input){
        if(input==null||input.productId()==null||input.content()==null||input.slug()==null||!input.slug().matches("[a-z0-9]+(?:-[a-z0-9]+)*")||input.slug().length()>120)throw new BadRequestException("Product, lowercase URL slug and content are required");
        input.content().validate(false);
        if ("links".equals(input.slug())) throw new BadRequestException("This URL is reserved. Choose a different slug.");
        InnovationProject p=id==null?new InnovationProject():get(id);
        if(id!=null)version(p,input.version());
        if(p.getPublishedAt()!=null&&(!p.getSlug().equals(input.slug())||!p.getProduct().getProductId().equals(input.productId())))throw new BadRequestException("A published project's URL and product cannot be changed");
        if(projects.existsBySlugAndIdNot(input.slug(),id==null?-1L:id)||projects.existsByProductProductIdAndIdNot(input.productId(),id==null?-1L:id))throw new BadRequestException("This URL or product already has an Innovation project");
        p.setProduct(products.findById(input.productId()).orElseThrow(()->new BadRequestException("Product does not exist")));
        p.setSlug(input.slug());p.setDraftContent(encode(input.content()));p.setUpdatedBy(security.getCurrentSub());
        projects.saveAndFlush(p);syncReferences(p,false);
        return view(p,true,false);
    }
    @Transactional public Map<String,Object> publish(Long id,Revision revision){
        InnovationProject p=get(id);version(p,revision==null?null:revision.version());
        InnovationContent c=decode(p.getDraftContent());c.validate(true);
        Product product=p.getProduct();
        if(!Boolean.TRUE.equals(product.getIsActive())||product.getPrice()==null||product.getPrice().signum()<=0)throw new BadRequestException("An active product with a positive price is required");
        // Commerce configuration is managed and validated by the existing product workflow.
        p.setPublishedContent(p.getDraftContent());p.setPublished(true);p.setPublishedAt(LocalDateTime.now());p.setUpdatedBy(security.getCurrentSub());
        syncReferences(p,true);projects.saveAndFlush(p);return view(p,true,false);
    }
    @Transactional public Map<String,Object> unpublish(Long id,Revision revision){
        InnovationProject p=get(id);version(p,revision==null?null:revision.version());p.setPublished(false);p.setUpdatedBy(security.getCurrentSub());projects.saveAndFlush(p);return view(p,true,false);
    }
    private void version(InnovationProject p,Long expected){if(expected==null||!Objects.equals(expected,p.getVersion()))throw new ResponseStatusException(HttpStatus.CONFLICT,"This project changed. Reload it before saving.");}
    private void syncReferences(InnovationProject p,boolean publishing){
        InnovationContent draft=decode(p.getDraftContent());
        Set<String> ids=new TreeSet<>(draft.imageIds());
        if(p.getPublishedContent()!=null)ids.addAll(decode(p.getPublishedContent()).imageIds());
        Map<String,Upload> locked=new LinkedHashMap<>();
        for(String id:ids){
            Upload u=uploads.lockById(id).filter(x->Boolean.TRUE.equals(x.getIsActive())).orElseThrow(()->new BadRequestException("Selected image no longer exists"));
            boolean own="INNOVATION_IMAGE".equals(u.getUploadType())&&String.valueOf(p.getId()).equals(u.getRelatedId());
            boolean productImage="PRODUCT_IMAGE".equals(u.getUploadType())&&String.valueOf(p.getProduct().getProductId()).equals(u.getRelatedId());
            if(!own&&!productImage)throw new BadRequestException("Select an image belonging to this project or its product");
            if(publishing&&draft.imageIds().contains(id)&&u.getProcessingStatus()!=ImageProcessingStatus.READY)throw new BadRequestException("Wait until all selected images are ready before publishing");
            locked.put(id,u);
        }
        for(Long id:draft.componentIds())if(!products.existsById(id))throw new BadRequestException("A linked component does not exist");
        var existing=refs.findByProjectId(p.getId());
        for(var ref:existing)if(!ids.contains(ref.getUpload().getUploadId()))refs.delete(ref);
        Set<String> retained=new HashSet<>();existing.forEach(r->retained.add(r.getUpload().getUploadId()));
        locked.forEach((id,u)->{if(!retained.contains(id)){var r=new InnovationMediaReference();r.setProject(p);r.setUpload(u);refs.save(r);}});
    }
    @SuppressWarnings("unchecked") private Map<String,Object> view(InnovationProject p,boolean admin,boolean preview){
        InnovationContent c=decode(admin||preview?p.getDraftContent():p.getPublishedContent());
        Map<String,Object> content=json.convertValue(c,Map.class);
        if(!admin)content.remove("permissionConfirmed");
        Map<String,Object> result=new LinkedHashMap<>();result.put("id",p.getId());result.put("slug",p.getSlug());result.put("content",content);result.put("product",productView(p.getProduct()));
        Map<String,Object> media=new LinkedHashMap<>();
        uploadService.getUploadResponses(new ArrayList<>(c.imageIds())).forEach((id,u)->{
            Map<String,Object> m=new LinkedHashMap<>();m.put("uploadId",id);m.put("thumbnailUrl",u.thumbnailUrl());m.put("mediumUrl",u.mediumUrl());m.put("largeUrl",u.largeUrl());m.put("processingStatus",u.processingStatus());media.put(id,m);
        });result.put("media",media);
        result.put("components",products.findAllById(c.componentIds()).stream().filter(x->Boolean.TRUE.equals(x.getIsActive())).map(this::productView).toList());
        if(admin){result.put("version",p.getVersion());result.put("status",p.isPublished()?"PUBLISHED":"DRAFT");result.put("everPublished",p.getPublishedAt()!=null);result.put("hasDraftChanges",!Objects.equals(p.getDraftContent(),p.getPublishedContent()));result.put("updatedAt",p.getUpdatedAt());}
        return result;
    }
    private Map<String,Object> productView(Product p){Map<String,Object> v=new LinkedHashMap<>();v.put("productId",p.getProductId());v.put("name",p.getName());v.put("price",p.getPrice());v.put("maxPrice",p.getMaxPrice());v.put("gstPercentage",p.getGstPercentage());v.put("stockQuantity",p.getStockQuantity());v.put("isActive",p.getIsActive());return v;}
    private String encode(InnovationContent c){try{return json.writeValueAsString(c);}catch(Exception e){throw new BadRequestException("Invalid showcase content");}}
    private InnovationContent decode(String value){try{return json.readValue(value,InnovationContent.class);}catch(Exception e){throw new IllegalStateException("Unable to read showcase content",e);}}
}
