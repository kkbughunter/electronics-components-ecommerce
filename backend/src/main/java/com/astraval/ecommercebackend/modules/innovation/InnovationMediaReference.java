package com.astraval.ecommercebackend.modules.innovation;
import jakarta.persistence.*;
import lombok.Data;
import com.astraval.ecommercebackend.modules.upload.Upload;
@Data @Entity @Table(name="innovation_media_references",uniqueConstraints=@UniqueConstraint(columnNames={"project_id","upload_id"}))
public class InnovationMediaReference {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @ManyToOne(optional=false) @JoinColumn(name="project_id") private InnovationProject project;
    @ManyToOne(optional=false) @JoinColumn(name="upload_id") private Upload upload;
}
