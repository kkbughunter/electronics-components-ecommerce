package com.astraval.ecommercebackend.modules.innovation;

import org.springframework.web.bind.annotation.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.http.ResponseEntity;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.web.multipart.MultipartFile;
import com.astraval.ecommercebackend.common.util.ApiResponseFactory;
import java.util.List;

@RestController
public class InnovationController {
    private final InnovationService service;private final InnovationMediaService media;
    public InnovationController(InnovationService service,InnovationMediaService media){this.service=service;this.media=media;}
    private Object ok(Object value){return ApiResponseFactory.ok(value,"Innovation loaded");}
    @GetMapping("/api/innovation") public Object list(@RequestParam(defaultValue="0")int page,@RequestParam(defaultValue="12")int size,@RequestParam(required=false)String topic){return ok(service.list(page,size,topic));}
    @GetMapping("/api/innovation/product/{productId}") public Object byProduct(@PathVariable Long productId){return ok(service.byProduct(productId));}
    @GetMapping("/api/innovation/{slug}") public Object detail(@PathVariable String slug){return ok(service.detail(slug));}
    @GetMapping("/api/innovation/links") public Object links(){return ok(service.links());}
    @GetMapping("/api/admin/innovation") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object adminList(){return ok(service.adminList());}
    @GetMapping("/api/admin/innovation/{id}") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object admin(@PathVariable Long id){return ok(service.admin(id));}
    @GetMapping("/api/admin/innovation/{id}/preview") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object preview(@PathVariable Long id){return ok(service.preview(id));}
    @PostMapping("/api/admin/innovation") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object create(@RequestBody InnovationService.Input input){return ResponseEntity.status(201).body(ok(service.save(null,input)));}
    @PutMapping("/api/admin/innovation/{id}") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object save(@PathVariable Long id,@RequestBody InnovationService.Input input){return ok(service.save(id,input));}
    @PostMapping("/api/admin/innovation/{id}/publish") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object publish(@PathVariable Long id,@RequestBody InnovationService.Revision revision){return ok(service.publish(id,revision));}
    @PostMapping("/api/admin/innovation/{id}/unpublish") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object unpublish(@PathVariable Long id,@RequestBody InnovationService.Revision revision){return ok(service.unpublish(id,revision));}
    @GetMapping("/api/admin/innovation/{id}/media") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object images(@PathVariable Long id){return ok(media.list(id));}
    @PostMapping(value="/api/admin/innovation/{id}/media",consumes="multipart/form-data") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object upload(@PathVariable Long id,@RequestParam("files")List<MultipartFile> files){return ResponseEntity.status(201).body(ok(media.upload(id,files)));}
    @DeleteMapping("/api/admin/innovation/{id}/media/{uploadId}") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object delete(@PathVariable Long id,@PathVariable String uploadId){media.delete(id,uploadId);return ok(null);}
    @ExceptionHandler({ResponseStatusException.class,ObjectOptimisticLockingFailureException.class}) public Object conflict(Exception e){return ResponseEntity.status(409).body(ApiResponseFactory.error("This project changed. Reload it before saving.",409));}
}
