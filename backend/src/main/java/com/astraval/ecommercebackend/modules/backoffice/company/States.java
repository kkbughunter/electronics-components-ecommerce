package com.astraval.ecommercebackend.modules.backoffice.company;
import java.util.*;
public final class States {
    public static final Map<String,String> ALL = new LinkedHashMap<>();
    /** Normalised spelling (letters only, lower case) -> GST state code. */
    private static final Map<String,String> LOOKUP = new HashMap<>();
    static {
        String[] values={"01:Jammu and Kashmir","02:Himachal Pradesh","03:Punjab","04:Chandigarh","05:Uttarakhand","06:Haryana","07:Delhi","08:Rajasthan","09:Uttar Pradesh","10:Bihar","11:Sikkim","12:Arunachal Pradesh","13:Nagaland","14:Manipur","15:Mizoram","16:Tripura","17:Meghalaya","18:Assam","19:West Bengal","20:Jharkhand","21:Odisha","22:Chhattisgarh","23:Madhya Pradesh","24:Gujarat","26:Dadra and Nagar Haveli and Daman and Diu","27:Maharashtra","29:Karnataka","30:Goa","31:Lakshadweep","32:Kerala","33:Tamil Nadu","34:Puducherry","35:Andaman and Nicobar Islands","36:Telangana","37:Andhra Pradesh","38:Ladakh"};
        for(String value:values) ALL.put(value.substring(0,2),value.substring(3));
        ALL.forEach((code,name)->LOOKUP.put(key(name),code));
        // Customers type their state freely: accept common abbreviations and older or alternative names.
        String[] aliases={"jk:01","jandk:01","hp:02","pb:03","ch:04","uttaranchal:05","hr:06","dl:07","newdelhi:07","nctofdelhi:07",
            "rj:08","up:09","br:10","sk:11","ar:12","nl:13","mn:14","mz:15","tr:16","ml:17","as:18","wb:19","jh:20",
            "od:21","or:21","orissa:21","cg:22","ct:22","chattisgarh:22","mp:23","gj:24","dn:26","dd:26","dnhdd:26",
            "dadraandnagarhaveli:26","damananddiu:26","mh:27","ka:29","ga:30","ld:31","kl:32","tn:33","py:34",
            "pondicherry:34","an:35","andamanandnicobar:35","tg:36","ts:36","telengana:36","ap:37","la:38"};
        for(String alias:aliases){String[] parts=alias.split(":");LOOKUP.put(parts[0],parts[1]);}
    }
    /** GST state code for a code ("33"), a name ("Tamil Nadu", "tamilnadu") or an abbreviation ("TN"); null when unknown. */
    public static String code(String value) {
        if(value==null)return null;
        String input=value.trim();
        if(ALL.containsKey(input))return input;
        return LOOKUP.get(key(input));
    }
    private static String key(String value) {
        return value.toLowerCase(Locale.ROOT).replace("&","and").replaceAll("[^a-z]","");
    }
    private States() {}
}
