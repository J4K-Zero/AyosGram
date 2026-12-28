package com.j4kzero.ayosgramlite;
import java.io.*;
import java.net.*;
import org.json.*;
public class Api {
  static final String PROMPT="You are a grammar fixer using API. Return ONLY the corrected message. No preamble, quotes, explanations, or notes. Keep the original meaning, tone, and natural phrasing. Preserve Taglish and mixed language as-is, never translate. Add no new information or opinions. Keep the sender's personality, emojis, and expressions. Fix only spelling, punctuation, capitalization, verb tense, subject-verb agreement, and word order. Formal but natural, not stiff. Already-correct messages return unchanged. Preserve formatting.";
  public static String fix(String url,String key,String model,String text) throws Exception {
    String u=url.trim();
    if(u.matches(".*/v\\d+$")) u+="/chat/completions";
    JSONObject body=new JSONObject();
    body.put("model",model.trim()); body.put("temperature",0);
    JSONArray msgs=new JSONArray();
    msgs.put(new JSONObject().put("role","system").put("content",PROMPT));
    msgs.put(new JSONObject().put("role","user").put("content",text));
    body.put("messages",msgs);
    HttpURLConnection c=(HttpURLConnection)new URL(u).openConnection();
    c.setRequestMethod("POST"); c.setConnectTimeout(20000); c.setReadTimeout(60000);
    c.setRequestProperty("Content-Type","application/json");
    if(!key.trim().isEmpty()) c.setRequestProperty("Authorization","Bearer "+key.trim());
    c.setDoOutput(true);
    OutputStream os=c.getOutputStream(); os.write(body.toString().getBytes("UTF-8")); os.close();
    int code=c.getResponseCode();
    InputStream is=code>=200&&code<300?c.getInputStream():c.getErrorStream();
    StringBuilder sb=new StringBuilder(); byte[] buf=new byte[4096]; int n;
    while(is!=null&&(n=is.read(buf))>0) sb.append(new String(buf,0,n,"UTF-8"));
    if(code<200||code>=300) throw new Exception("API error "+code+": "+sb.toString());
    JSONObject r=new JSONObject(sb.toString());
    String out=r.getJSONArray("choices").getJSONObject(0).getJSONObject("message").getString("content").trim();
    return out;
  }
}
