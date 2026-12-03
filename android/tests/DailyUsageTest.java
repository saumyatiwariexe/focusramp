import app.focusramp.DailyUsage;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;

public class DailyUsageTest {
    static void equal(long expected,long actual) { if(expected!=actual) throw new AssertionError(expected+" != "+actual); }
    public static void main(String[] args) {
        ZoneId india=ZoneId.of("Asia/Kolkata");
        long midnight=ZonedDateTime.of(2026,12,4,0,0,30,0,india).toInstant().toEpochMilli();
        List<DailyUsage.Segment> split=DailyUsage.split(midnight,60_000,india);
        equal(2,split.size());
        equal(30_000,split.get(0).milliseconds);
        equal(30_000,split.get(1).milliseconds);
        equal(3,split.get(0).day.getDayOfMonth());
        equal(4,split.get(1).day.getDayOfMonth());
        equal(30_000,DailyUsage.activeToday(midnight,60_000,india));
        equal(0,DailyUsage.activeToday(midnight,0,india));
        equal(86_370_000,DailyUsage.untilMidnight(midnight,india));
        ZoneId newYork=ZoneId.of("America/New_York");
        long spring=ZonedDateTime.of(2026,3,8,3,0,30,0,newYork).toInstant().toEpochMilli();
        equal(60_000,DailyUsage.split(spring,60_000,newYork).get(0).milliseconds);
        equal(1,DailyUsage.split(spring,60_000,newYork).size());
        System.out.println("10 local-day usage checks passed");
    }
}
