package com.astraval.ecommercebackend.modules.innovation;

import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import com.astraval.ecommercebackend.common.exception.*;
import com.astraval.ecommercebackend.common.util.SecurityUtil;
import com.astraval.ecommercebackend.modules.upload.*;
import com.astraval.ecommercebackend.modules.upload.dto.UploadResponse;

@Service @Transactional(readOnly=true)
public class InnovationMediaService {
    private final InnovationRepository projects;private final UploadRepository uploads;private final UploadService responses;
    private final R2StorageService storage;private final ImageConversionService images;private final SecurityUtil security;private final InnovationMediaReferenceRepository refs;
    public InnovationMediaService(InnovationRepository projects,UploadRepository uploads,UploadService responses,R2StorageService storage,ImageConversionService images,SecurityUtil security,InnovationMediaReferenceRepository refs){this.projects=projects;this.uploads=uploads;this.responses=responses;this.storage=storage;this.images=images;this.security=security;this.refs=refs;}
    private InnovationProject project(Long id){return projects.findById(id).orElseThrow(()->new ResourceNotFoundException("Innovation not found"));}
    public List<UploadResponse> list(Long id){
        var p=project(id);List<UploadResponse> result=new ArrayList<>(responses.getProductImages(p.getProduct().getProductId()));
        uploads.findByRelatedIdAndUploadTypeAndIsActiveTrueOrderByCreatedDtAsc(id.toString(),"INNOVATION_IMAGE").stream().map(responses::toUploadResponse).forEach(result::add);return result;
    }
    @Transactional public List<UploadResponse> upload(Long id,List<MultipartFile> files){
        project(id);if(files==null||files.isEmpty()||files.size()>8)throw new BadRequestException("Choose 1 to 8 images");
        if(!storage.isEnabled())throw new BadRequestException("Image storage is not configured");
        List<String> keys=new ArrayList<>();List<UploadResponse> result=new ArrayList<>();
        try{for(var file:files){
            var info=images.inspect(file);String name=file.getOriginalFilename();if(name==null||name.length()>500||name.contains(".."))throw new BadRequestException("Invalid filename");
            Upload u=new Upload();u.setUploadId(UUID.randomUUID().toString());u.setFilename(name);u.setStoredFilename("source");u.setUploadType("INNOVATION_IMAGE");u.setRelatedId(id.toString());u.setCreatedBy(security.getCurrentSub());u.setFileType(info.contentType());u.setOriginalWidth(info.width());u.setOriginalHeight(info.height());u.setUploadedPath("innovation/"+id+"/"+u.getUploadId()+"/source");
            storage.upload(u.getUploadedPath(),file.getBytes(),info.contentType());keys.add(u.getUploadedPath());result.add(responses.toUploadResponse(uploads.save(u)));
        }return result;}catch(Exception e){keys.forEach(storage::deleteQuietly);if(e instanceof BadRequestException b)throw b;throw new IllegalStateException("Unable to upload showcase images",e);}
    }
    @Transactional public void delete(Long id,String uploadId){
        project(id);var u=uploads.lockById(uploadId).filter(x->"INNOVATION_IMAGE".equals(x.getUploadType())&&id.toString().equals(x.getRelatedId())).orElseThrow(()->new ResourceNotFoundException("Image not found"));
        if(u.getProcessingStatus()==ImageProcessingStatus.PENDING||u.getProcessingStatus()==ImageProcessingStatus.PROCESSING)throw new BadRequestException("Wait for image processing to finish before deleting this image");
        if(refs.existsByUploadUploadId(uploadId))throw new BadRequestException("This image is used by a draft or published showcase");
        storage.deleteQuietly(u.getUploadedPath());storage.deleteQuietly(u.getThumbnailObjectKey());storage.deleteQuietly(u.getMediumObjectKey());storage.deleteQuietly(u.getLargeObjectKey());uploads.delete(u);
    }
}
