package app.focusramp;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.view.View;
import java.time.LocalDate;
import java.time.format.TextStyle;
import java.util.Locale;

final class DashboardCharts {
    static int dp(Context c, float value) { return Math.round(value*c.getResources().getDisplayMetrics().density); }
    static Paint paint(int color, float stroke, boolean fill) {
        Paint p=new Paint(3); p.setColor(color); p.setStyle(fill?Paint.Style.FILL:Paint.Style.STROKE); p.setStrokeWidth(stroke); p.setStrokeCap(Paint.Cap.ROUND); return p;
    }
    static final class BudgetRail extends View {
        final SharedPreferences prefs;
        BudgetRail(Context c,SharedPreferences p) { super(c);prefs=p; }
        @Override protected void onDraw(Canvas c) {
            super.onDraw(c);
            float left=0,right=getWidth(),mid=getHeight()/2f,r=dp(getContext(),7);
            RectF track=new RectF(left,mid-r,right,mid+r);
            c.drawRoundRect(track,r,r,paint(0xff385245,0,true));
            long used=Math.max(0,prefs.getLong("used."+LocalDate.now(),0));
            int guide=Math.max(1,Plan.budget(prefs));
            float portion=Math.min(1f,used/(guide*60000f));
            if(portion>0)c.drawRoundRect(new RectF(left,mid-r,left+(right-left)*portion,mid+r),r,r,paint(0xff72d696,0,true));
            Paint tick=paint(0xff172a21,dp(getContext(),2),false);
            for(int i=1;i<4;i++){float x=left+(right-left)*i/4f;c.drawLine(x,mid-r+dp(getContext(),3),x,mid+r-dp(getContext(),3),tick);}
            setContentDescription(Math.round(portion*100)+" percent of daily selected-app guide used");
        }
    }
    static final class AppBar extends View {
        final float portion;
        AppBar(Context c,float value) { super(c);portion=Math.max(0,Math.min(1,value));setContentDescription(Math.round(portion*100)+" percent of selected-app phone time"); }
        @Override protected void onDraw(Canvas c) {
            super.onDraw(c);
            float r=dp(getContext(),3),y=getHeight()/2f;
            c.drawRoundRect(new RectF(0,y-r,getWidth(),y+r),r,r,paint(0xffe9efea,0,true));
            if(portion>0)c.drawRoundRect(new RectF(0,y-r,getWidth()*portion,y+r),r,r,paint(0xff53b873,0,true));
        }
    }
    static final class ProgressStrip extends View {
        final SharedPreferences prefs;
        ProgressStrip(Context c,SharedPreferences p) { super(c);prefs=p;setMinimumHeight(dp(c,18)); }
        @Override protected void onDraw(Canvas c) {
            super.onDraw(c);
            float y=getHeight()/2f, left=dp(getContext(),2), right=getWidth()-dp(getContext(),2);
            float radius=dp(getContext(),5);
            c.drawRoundRect(new RectF(left,y-radius,right,y+radius),radius,radius,paint(0xffe5e7eb,0,true));
            long used=prefs.getLong("used."+LocalDate.now(),0);
            float portion=Math.min(1f,used/(Math.max(1,Plan.budget(prefs))*60000f));
            if(portion>0)c.drawRoundRect(new RectF(left,y-radius,left+(right-left)*portion,y+radius),radius,radius,paint(0xff2f9e58,0,true));
            setContentDescription(Math.round(portion*100)+" percent of daily selected-app guide");
        }
    }
    static final class Ring extends View {
        final SharedPreferences prefs;
        Ring(Context c, SharedPreferences p) { super(c); prefs=p; setMinimumHeight(dp(c,182)); }
        @Override protected void onDraw(Canvas c) {
            super.onDraw(c);
            float d=Math.min(getWidth(),getHeight())*.72f, cx=getWidth()/2f, cy=getHeight()/2f;
            float stroke=dp(getContext(),14); RectF arc=new RectF(cx-d/2,cy-d/2,cx+d/2,cy+d/2);
            c.drawArc(arc,135,270,false,paint(0xffe5e7eb,stroke,false));
            long used=prefs.getLong("used."+LocalDate.now(),0);
            int budget=Math.max(1,Plan.budget(prefs));
            float progress=Math.min(1f,used/(budget*60000f));
            c.drawArc(arc,135,270*progress,false,paint(0xff2f9e58,stroke,false));
            Paint number=paint(0xff262626,0,true); number.setTextAlign(Paint.Align.CENTER); number.setTextSize(dp(getContext(),31)); number.setFakeBoldText(true);
            String value=String.valueOf(used/60000);
            c.drawText(value,cx,cy+dp(getContext(),3),number);
            Paint unit=paint(0xff65686d,0,true); unit.setTextAlign(Paint.Align.CENTER); unit.setTextSize(dp(getContext(),13));
            c.drawText("of "+budget+" min",cx,cy+dp(getContext(),25),unit);
            setContentDescription(value+" of "+budget+" selected-app minutes today");
        }
    }
    static final class Week extends View {
        final SharedPreferences prefs;
        final boolean scrolls;
        Week(Context c,SharedPreferences p,boolean showScrolls) { super(c);prefs=p;scrolls=showScrolls;setMinimumHeight(dp(c,174)); }
        @Override protected void onDraw(Canvas c) {
            super.onDraw(c);
            float[] values=new float[7]; float max=1; float total=0;
            StringBuilder description=new StringBuilder(scrolls?"Scrolls: ":"Selected-app minutes: ");
            for(int i=0;i<7;i++) {
                LocalDate date=LocalDate.now().minusDays(6-i);
                values[i]=scrolls?prefs.getInt("scroll."+date,0):prefs.getLong("used."+date,0)/60000f;
                max=Math.max(max,values[i]);
                total+=values[i];
                description.append(date.getDayOfWeek().getDisplayName(TextStyle.SHORT,Locale.getDefault())).append(" ").append((int)values[i]).append(", ");
            }
            float left=dp(getContext(),8), right=getWidth()-dp(getContext(),8);
            float top=dp(getContext(),14), bottom=getHeight()-dp(getContext(),31);
            c.drawLine(left,bottom,right,bottom,paint(0xffdfe3e7,dp(getContext(),1),false));
            if(total==0) {
                Paint empty=paint(0xff8b8f94,0,true);empty.setTextAlign(Paint.Align.CENTER);empty.setTextSize(dp(getContext(),13));
                c.drawText(scrolls?"Your first scroll will appear here":"Your first minute will appear here",getWidth()/2f,(top+bottom)/2f,empty);
            }
            float slot=(right-left)/7f, bar=Math.min(slot*.46f,dp(getContext(),32));
            Paint label=paint(0xff65686d,0,true);label.setTextAlign(Paint.Align.CENTER);label.setTextSize(dp(getContext(),12));
            for(int i=0;i<7;i++) {
                float x=left+slot*(i+.5f), h=values[i]/max*(bottom-top);
                if(values[i]>0) {
                    Paint fill=paint(i==6?0xff2f9e58:0xff94d5a5,0,true);
                    c.drawRoundRect(new RectF(x-bar/2,bottom-h,x+bar/2,bottom),dp(getContext(),5),dp(getContext(),5),fill);
                }
                String day=LocalDate.now().minusDays(6-i).getDayOfWeek().getDisplayName(TextStyle.SHORT,Locale.getDefault());
                if(day.length()>2) day=day.substring(0,2);
                c.drawText(day,x,getHeight()-dp(getContext(),8),label);
            }
            setContentDescription(description.toString());
        }
    }
    static final class Heatmap extends View {
        final SharedPreferences prefs;
        Heatmap(Context c,SharedPreferences p) { super(c);prefs=p;setMinimumHeight(dp(c,126)); }
        @Override protected void onDraw(Canvas c) {
            super.onDraw(c);
            int[] color={0xffebedf0,0xffbce2c5,0xff78c88f,0xff39a65a,0xff21733d};
            float size=Math.min(dp(getContext(),24),(getWidth()-dp(getContext(),18))/7f-dp(getContext(),6));
            float step=size+dp(getContext(),6), left=(getWidth()-7*step)/2;
            StringBuilder description=new StringBuilder("Last 28 days of scroll activity: ");
            for(int i=0;i<28;i++) {
                LocalDate date=LocalDate.now().minusDays(27-i);
                int value=prefs.getInt("scroll."+date,0);
                int level=value==0?0:value<3?1:value<8?2:value<16?3:4;
                float x=left+(i%7)*step, y=dp(getContext(),12)+(i/7)*step;
                c.drawRoundRect(new RectF(x,y,x+size,y+size),dp(getContext(),3),dp(getContext(),3),paint(color[level],0,true));
                description.append(date).append(" ").append(value).append("; ");
            }
            setContentDescription(description.toString());
        }
    }
}
