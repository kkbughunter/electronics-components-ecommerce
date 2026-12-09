package com.astraval.ecommercebackend.modules.backoffice.finance;

import com.astraval.ecommercebackend.common.util.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/finance/overall")
@PreAuthorize("hasRole('SUPER_ADMIN')")
public class OverallReportController {
    private final OverallReportService reports;
    public OverallReportController(OverallReportService reports){this.reports=reports;}
    @GetMapping
    public ApiResponse<OverallReportService.Report> report(){return ApiResponseFactory.ok(reports.report(),"Overall report fetched");}
}
