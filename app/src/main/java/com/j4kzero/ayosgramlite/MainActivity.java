package com.j4kzero.ayosgramlite;
import android.app.Activity;
import android.content.*;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.view.*;
import android.widget.*;
public class MainActivity extends Activity {
  EditText input,apiUrl,apiKey,apiModel; TextView output; SharedPreferences prefs;
  GradientDrawable box(int color,int radius){
    GradientDrawable d=new GradientDrawable(); d.setColor(color);
    d.setCornerRadius(radius); return d;
  }
  TextView label(String t){
    TextView v=new TextView(this); v.setText(t); v.setTextColor(0xFFB5BAC1);
    v.setTextSize(12); v.setTypeface(Typeface.DEFAULT_BOLD); return v;
  }
  Button btn(String t,int color){
    Button b=new Button(this); b.setText(t); b.setTextColor(0xFFFFFFFF);
    b.setBackground(box(color,36)); b.setAllCaps(false); b.setTextSize(16);
    b.setPadding(24,20,24,20); return b;
  }
  EditText field(String hint,String val){
    EditText e=new EditText(this); e.setHint(hint); e.setText(val);
    e.setHintTextColor(0xFF80848E); e.setTextColor(0xFFF2F3F5);
    e.setBackground(box(0xFF383A40,36)); e.setPadding(36,28,36,28);
    e.setTextSize(15); e.setSingleLine(true); return e;
  }
  LinearLayout.LayoutParams lp2(){
    LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,-2); p.topMargin=16; return p;
  }
  protected void onCreate(Bundle s){
    super.onCreate(s);
    ScrollView scroll=new ScrollView(this); scroll.setBackgroundColor(0xFF313338);
    LinearLayout root=new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL);
    root.setPadding(48,64,48,48); scroll.addView(root);
    TextView title=new TextView(this); title.setText("AyosGram Lite");
    title.setTextSize(30); title.setTypeface(Typeface.DEFAULT_BOLD);
    title.setTextColor(0xFF00A3FF); root.addView(title);
    TextView sub=new TextView(this);
    sub.setText("AI grammar fixer with your own API. Offline rules if no API.");
    sub.setTextColor(0xFFB5BAC1); sub.setTextSize(14); sub.setPadding(0,8,0,36);
    root.addView(sub);
    prefs=getSharedPreferences("ayosgram",MODE_PRIVATE);
    root.addView(label("API URL"));
    apiUrl=field("https://integrate.api.nvidia.com/v1/chat/completions",prefs.getString("url",""));
    root.addView(apiUrl,lp2());
    TextView kl=label("API KEY"); kl.setPadding(0,28,0,0); root.addView(kl);
    apiKey=field("Paste your API key",prefs.getString("key",""));
    apiKey.setInputType(0x00000081);
    root.addView(apiKey,lp2());
    TextView ml=label("MODEL"); ml.setPadding(0,28,0,0); root.addView(ml);
    apiModel=field("qwen/qwen4-35b-a3b",prefs.getString("model",""));
    root.addView(apiModel,lp2());
    Button save=btn("Save API",0xFF4E5058);
    LinearLayout.LayoutParams sl=new LinearLayout.LayoutParams(-1,-2); sl.topMargin=24; sl.bottomMargin=36;
    root.addView(save,sl);
    save.setOnClickListener(v->{
      prefs.edit().putString("url",apiUrl.getText().toString().trim())
        .putString("key",apiKey.getText().toString().trim())
        .putString("model",apiModel.getText().toString().trim()).apply();
      Toast.makeText(this,"API saved!",Toast.LENGTH_SHORT).show();
    });
    root.addView(label("YOUR MESSAGE"));
    input=new EditText(this); input.setHint("Paste your message here...");
    input.setHintTextColor(0xFF80848E); input.setTextColor(0xFFF2F3F5);
    input.setBackground(box(0xFF383A40,36)); input.setPadding(36,32,36,32);
    input.setMinLines(5); input.setGravity(Gravity.TOP); input.setTextSize(17);
    LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2);
    lp.topMargin=16; root.addView(input,lp);
    LinearLayout row=new LinearLayout(this); row.setOrientation(LinearLayout.HORIZONTAL);
    lp=new LinearLayout.LayoutParams(-1,-2); lp.topMargin=28; root.addView(row,lp);
    Button clear=btn("Clear",0xFF4E5058);
    Button fix=btn("Fix Grammar",0xFF1877F2);
    LinearLayout.LayoutParams a=new LinearLayout.LayoutParams(0,-2,1f); a.rightMargin=12;
    LinearLayout.LayoutParams b=new LinearLayout.LayoutParams(0,-2,2f); b.leftMargin=12;
    row.addView(clear,a); row.addView(fix,b);
    TextView ol=label("FIXED VERSION"); ol.setPadding(0,44,0,16); root.addView(ol);
    output=new TextView(this); output.setText("Fixed text will appear here.");
    output.setTextColor(0xFFF2F3F5); output.setTextSize(17);
    output.setBackground(box(0xFF383A40,36)); output.setPadding(36,32,36,32);
    output.setMinLines(4); root.addView(output);
    Button copy=btn("Copy fixed text",0xFF4E5058);
    lp=new LinearLayout.LayoutParams(-1,-2); lp.topMargin=28; root.addView(copy,lp);
    TextView foot=new TextView(this);
    foot.setText("AyosGram Lite v1.1 · J4K Zero");
    foot.setTextColor(0xFF80848E); foot.setTextSize(12); foot.setGravity(Gravity.CENTER);
    foot.setPadding(0,40,0,0); root.addView(foot);
    fix.setOnClickListener(v->{
      String text=input.getText().toString();
      String url=apiUrl.getText().toString().trim();
      String key=apiKey.getText().toString().trim();
      String model=apiModel.getText().toString().trim();
      if(url.isEmpty()||model.isEmpty()){
        String r=Grammar.fix(text);
        output.setText(r.isEmpty()?"Fixed text will appear here.":r);
        return;
      }
      output.setText("Fixing...");
      new Thread(()->{
        try{
          String r=Api.fix(url,key,model,text);
          runOnUiThread(()->output.setText(r));
        }catch(Exception e){
          runOnUiThread(()->output.setText("Error: "+e.getMessage()));
        }
      }).start();
    });
    clear.setOnClickListener(v->{ input.setText(""); output.setText("Fixed text will appear here."); });
    copy.setOnClickListener(v->{
      ClipboardManager cm=(ClipboardManager)getSystemService(CLIPBOARD_SERVICE);
      cm.setPrimaryClip(ClipData.newPlainText("AyosGram",output.getText().toString()));
      Toast.makeText(this,"Copied!",Toast.LENGTH_SHORT).show();
    });
    setContentView(scroll);
  }
}
