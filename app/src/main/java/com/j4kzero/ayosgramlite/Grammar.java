package com.j4kzero.ayosgramlite;
import java.util.*;
import java.util.regex.*;
public class Grammar {
  static final Map<String,String> WORDS=new HashMap<>();
  static{ String[][] p={
   {"sya","siya"},{"sya.","siya."},{"kase","kasi"},{"kc","kasi"},{"hinde","hindi"},{"di","hindi"},{"nd","hindi"},
   {"lng","lang"},{"naman","naman"},{"den","din"},{"rin","rin"},{"yung","yung"},{"ung","yung"},{"eto","ito"},
   {"teh","teh"},{"musta","kamusta"},{"kamusta","kamusta"},{"salamat","salamat"},{"pls","please"},{"plz","please"},
   {"dont","don't"},{"cant","can't"},{"wont","won't"},{"didnt","didn't"},{"doesnt","doesn't"},{"isnt","isn't"},
   {"arent","aren't"},{"wasnt","wasn't"},{"werent","weren't"},{"havent","haven't"},{"hasnt","hasn't"},
   {"im","I'm"},{"ive","I've"},{"ill","I'll"},{"id","I'd"},{"youre","you're"},{"theyre","they're"},{"weve","we've"},
   {"thats","that's"},{"whats","what's"},{"lets","let's"},{"gonna","going to"},{"wanna","want to"},{"gotta","got to"},
   {"teh","the"},{"recieve","receive"},{"adress","address"},{"seperate","separate"},{"occured","occurred"},
   {"accomodate","accommodate"},{"definately","definitely"},{"enviroment","environment"},{"goverment","government"},
   {"neccessary","necessary"},{"occurence","occurrence"},{"publich","public"},{"realy","really"},{"verry","very"},
   {"wich","which"},{"withing","within"},{"writen","written"},{"languge","language"},{"grammer","grammar"},
   {"sentense","sentence"},{"tommorrow","tomorrow"},{"tomorow","tomorrow"},{"yestarday","yesterday"},
   {"becuase","because"},{"becuse","because"},{"becouse","because"},{"freind","friend"},{"frend","friend"},{"thier","their"},
   {"alot","a lot"},{"aswell","as well"},{"infact","in fact"},{"eachother","each other"},{"everytime","every time"},
   {"i","I"},{"u","you"},{"ur","your"},{"y","why"},{"r","are"},{"2","to"},{"4","for"},{"b4","before"},{"l8r","later"},
   {"msg","message"},{"txt","text"},{"info","info"},{"pic","picture"},{"app","app"},{"ok","okay"},{"okey","okay"},
   {"has","has"},{"have","have"},{"is","is"},{"are","are"}
  }; for(String[] e:p) WORDS.put(e[0],e[1]); }
  static final String[][] PHRASES={
   {"i has","I have"},{"i is","I am"},{"i are","I am"},{"i was goes","I went"},{"she dont","she doesn't"},
   {"he dont","he doesn't"},{"it dont","it doesn't"},{"they was","they were"},{"we was","we were"},
   {"you was","you were"},{"me and my friend was","my friend and I were"},{"me and my friend","my friend and I"},{"me and him","he and I"},{"me and her","she and I"},
   {"more better","better"},{"more good","better"},{"most best","best"},{"a apple","an apple"},{"a orange","an orange"},
   {"a hour","an hour"},{"a honest","an honest"},{"an university","a university"},{"an user","a user"},
   {"could of","could have"},{"should of","should have"},{"would of","would have"},{"must of","must have"},
   {"your welcome","you're welcome"},{"their is","there is"},{"their are","there are"},{"your the best","you're the best"},
   {"i am agree","I agree"},{"i am disagree","I disagree"},{"discuss about","discuss"},{"return back","return"},
   {"repeat again","repeat"},{"free gift","gift"},{"past history","history"},{"end result","result"}
  };
  public static String fix(String in){
    if(in==null) return "";
    String s=in.trim().replaceAll("[ \\t]+"," ");
    if(s.isEmpty()) return s;
    for(String[] ph:PHRASES){
      s=Pattern.compile("(?i)\\b"+Pattern.quote(ph[0])+"\\b").matcher(s)
        .replaceAll(Matcher.quoteReplacement(ph[1]));
    }
    // word fixes, keep capitalization style
    Matcher m=Pattern.compile("[A-Za-z']+").matcher(s); StringBuffer sb=new StringBuffer();
    while(m.find()){
      String w=m.group(), low=w.toLowerCase(Locale.US), rep=WORDS.get(low);
      if(rep!=null && !rep.equals(low)){
        if(Character.isUpperCase(w.charAt(0)) && rep.length()>0)
          rep=Character.toUpperCase(rep.charAt(0))+rep.substring(1);
        m.appendReplacement(sb,Matcher.quoteReplacement(rep));
      } else m.appendReplacement(sb,Matcher.quoteReplacement(w));
    }
    m.appendTail(sb); s=sb.toString();
    s=s.replaceAll("\\b(\\w+)(\\s+\\1\\b)+","$1");            // duplicate words
    s=s.replaceAll("\\s+([,.!?;:])","$1");                    // space before punctuation
    s=s.replaceAll("([,.!?;:])([A-Za-z])","$1 $2");          // space after punctuation
    s=s.replaceAll("\\bi\\b","I");
    // capitalize sentence starts
    StringBuilder out=new StringBuilder(); boolean cap=true;
    for(char c:s.toCharArray()){
      if(cap && Character.isLetter(c)){ out.append(Character.toUpperCase(c)); cap=false; }
      else { out.append(c); if(c=='.'||c=='!'||c=='?') cap=true; }
    }
    s=out.toString().trim();
    if(!s.isEmpty() && ".!?".indexOf(s.charAt(s.length()-1))<0 && s.length()>2) s+=".";
    return s;
  }
}
