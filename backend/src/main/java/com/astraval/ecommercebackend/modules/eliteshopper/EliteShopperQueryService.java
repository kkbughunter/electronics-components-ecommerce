package com.astraval.ecommercebackend.modules.eliteshopper;

import static com.astraval.ecommercebackend.modules.eliteshopper.dto.EliteShopperPublicDtos.*;

import java.math.BigDecimal;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.astraval.ecommercebackend.common.exception.ResourceNotFoundException;
import com.astraval.ecommercebackend.modules.user.UserRepository;

@Service
public class EliteShopperQueryService {
    private final EliteShopperEventRepository events; private final EliteShopperPrizeRepository prizes;
    private final EliteShopperAchievementRepository achievements; private final EliteShopperReconciliationService reconciliation;
    private final UserRepository users;
    public EliteShopperQueryService(EliteShopperEventRepository events,EliteShopperPrizeRepository prizes,EliteShopperAchievementRepository achievements,
            EliteShopperReconciliationService reconciliation,UserRepository users){this.events=events;this.prizes=prizes;this.achievements=achievements;this.reconciliation=reconciliation;this.users=users;}

    @Transactional(readOnly=true)
    public List<EventSummary> list(){return events.findAllByOrderByStartAtDesc().stream().filter(this::isPublic)
            .map(e->new EventSummary(e.getSlug(),e.getName(),e.getStartAt(),e.getEndAt(),e.getStatus(),e.isShowAmounts())).toList();}

    @Transactional
    public EventDetail getForSubject(String slug,String subject,boolean admin){
        Long userId=null;
        if(subject!=null) try { userId=users.findByUserIdAndIsActiveTrue(Long.valueOf(subject)).map(u->u.getUserId()).orElse(null); }
        catch(NumberFormatException ignored) { userId=null; }
        return get(slug,userId,admin);
    }

    @Transactional
    public EventDetail get(String slug,Long viewerUserId,boolean admin){
        var event=events.findBySlug(slug).filter(e->admin||isPublic(e)).orElseThrow(()->new ResourceNotFoundException("Elite Shopper event not found"));
        if(event.getStatus()==EliteShopperEventStatus.PUBLISHED&&!event.getEndAt().isAfter(java.time.Instant.now())) {
            reconciliation.reconcile(event.getId());
            event.setStatus(EliteShopperEventStatus.COMPLETED);
        }
        var prizeRows=prizes.findByEventIdOrderByPositionAsc(event.getId());
        var rows=achievements.findByEventIdOrderByRankPositionAsc(event.getId());
        var leaderboard=(admin?rows.stream():rows.stream().limit(10)).map(a->standing(a,event.isShowAmounts()||admin||Objects.equals(a.getUserId(),viewerUserId),admin||Objects.equals(a.getUserId(),viewerUserId))).toList();
        var winners=rows.stream().filter(a->a.getPrizePosition()!=null).sorted(Comparator.comparing(EliteShopperAchievement::getPrizePosition))
                .map(a->standing(a,event.isShowAmounts()||admin||Objects.equals(a.getUserId(),viewerUserId),admin||Objects.equals(a.getUserId(),viewerUserId))).toList();
        MyStanding mine=viewerUserId==null?null:rows.stream().filter(a->Objects.equals(a.getUserId(),viewerUserId)).findFirst()
                .map(a->mine(a,prizeRows)).orElseGet(()->mine(BigDecimal.ZERO,0,null,prizeRows));
        var publicPrizes=prizeRows.stream().map(p->new Prize(p.getPosition(),p.getQualifyingAmount(),p.getPrizeText(),p.getProduct().getProductId(),p.getProduct().getName(),com.astraval.ecommercebackend.common.util.Slugs.productPath(p.getProduct().getName(),p.getProduct().getProductId()))).toList();
        return new EventDetail(event.getSlug(),event.getName(),event.getDescription(),event.getStartAt(),event.getEndAt(),event.getStatus(),event.isShowAmounts(),publicPrizes,winners,leaderboard,mine);
    }
    private boolean isPublic(EliteShopperEvent e){return e.getStatus()!=EliteShopperEventStatus.DRAFT && e.getPublishedAt()!=null;}
    private Standing standing(EliteShopperAchievement a,boolean showAmount,boolean showName){return new Standing(a.getRankPosition(),showName?a.getDisplayName():mask(a.getDisplayName()),showAmount?a.getValidPaidTotal():null,a.getPrizePosition());}
    private MyStanding mine(EliteShopperAchievement a,List<EliteShopperPrize> prizeRows){return mine(a.getValidPaidTotal(),a.getRankPosition(),a.getPrizePosition(),prizeRows);}
    private MyStanding mine(BigDecimal amount,int rank,Integer prizePosition,List<EliteShopperPrize> prizeRows){Integer next=null;BigDecimal remaining=BigDecimal.ZERO;for(var p:prizeRows.stream().sorted(Comparator.comparingInt(EliteShopperPrize::getPosition).reversed()).toList())if(amount.compareTo(p.getQualifyingAmount())<0){next=p.getPosition();remaining=p.getQualifyingAmount().subtract(amount);break;}return new MyStanding(rank,amount,prizePosition,next,remaining);}
    static String mask(String name){if(name==null||name.isBlank())return "Shopper";return Arrays.stream(name.trim().split("\\s+")).map(part->part.length()<=2?part.charAt(0)+"***":part.substring(0,2)+"***").reduce((a,b)->a+" "+b).orElse("Shopper");}
}
