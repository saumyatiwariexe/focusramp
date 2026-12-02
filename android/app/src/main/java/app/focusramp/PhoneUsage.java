package app.focusramp;

import android.app.AppOpsManager;
import android.app.usage.UsageStats;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.os.Process;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Device-reported foreground time, kept separate from FocusRamp's accessibility estimate. */
final class PhoneUsage {
    static boolean hasAccess(Context context) {
        AppOpsManager ops=(AppOpsManager)context.getSystemService(Context.APP_OPS_SERVICE);
        return ops!=null && ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),context.getPackageName())==AppOpsManager.MODE_ALLOWED;
    }
    static Map<String,Long> today(Context context) {
        if(!hasAccess(context)) return null;
        UsageStatsManager manager=(UsageStatsManager)context.getSystemService(Context.USAGE_STATS_SERVICE);
        if(manager==null) return null;
        long start=LocalDate.now().atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli();
        List<UsageStats> stats=manager.queryUsageStats(UsageStatsManager.INTERVAL_DAILY,start,System.currentTimeMillis());
        if(stats==null) return null;
        Map<String,Long> totals=new HashMap<>();
        for(UsageStats item:stats) if(item!=null && item.getPackageName()!=null)
            totals.merge(item.getPackageName(),Math.max(0,item.getTotalTimeInForeground()),Long::sum);
        return totals;
    }
}
