package app.focusramp;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;

/** Splits one monotonic foreground interval across local calendar days. */
public final class DailyUsage {
    public static final class Segment {
        public final LocalDate day;
        public final long milliseconds;
        Segment(LocalDate day,long milliseconds) { this.day=day; this.milliseconds=milliseconds; }
    }
    private DailyUsage() {}

    public static List<Segment> split(long endWallMs,long elapsedMs,ZoneId zone) {
        ArrayList<Segment> result=new ArrayList<>();
        if(elapsedMs<=0) return result;
        long cursor=Math.max(0,endWallMs-elapsedMs);
        while(cursor<endWallMs) {
            LocalDate day=Instant.ofEpochMilli(cursor).atZone(zone).toLocalDate();
            long boundary=day.plusDays(1).atStartOfDay(zone).toInstant().toEpochMilli();
            long end=Math.min(endWallMs,boundary);
            if(end<=cursor) break;
            result.add(new Segment(day,end-cursor));
            cursor=end;
        }
        return result;
    }

    public static long activeToday(long endWallMs,long elapsedMs,ZoneId zone) {
        if(elapsedMs<=0) return 0;
        LocalDate today=Instant.ofEpochMilli(endWallMs).atZone(zone).toLocalDate();
        long midnight=today.atStartOfDay(zone).toInstant().toEpochMilli();
        return Math.max(0,endWallMs-Math.max(endWallMs-elapsedMs,midnight));
    }

    public static long untilMidnight(long nowWallMs,ZoneId zone) {
        LocalDate today=Instant.ofEpochMilli(nowWallMs).atZone(zone).toLocalDate();
        return Math.max(1,today.plusDays(1).atStartOfDay(zone).toInstant().toEpochMilli()-nowWallMs);
    }
}
