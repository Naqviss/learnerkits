"use client";
import Script from "next/script";
import { useEffect, useState } from "react";

const KEY="learnerkits-cookie-consent-v1";
type Choice="all"|"essential";

// EEA, UK and Switzerland: Google Analytics stays in cookieless mode there until the visitor allows analytics.
const strictRegions=["AT","BE","BG","HR","CY","CZ","DK","EE","FI","FR","DE","GR","HU","IE","IT","LV","LT","LU","MT","NL","PL","PT","RO","SK","SI","ES","SE","IS","LI","NO","GB","CH"];

declare global { interface Window { gtag?: (...args: unknown[]) => void } }

function updateGoogleConsent(choice:Choice|null){
 if(!choice||typeof window.gtag!=="function")return;
 window.gtag("consent","update",{analytics_storage:choice==="all"?"granted":"denied"});
}

/**
 * Google Analytics loads for every visitor with Consent Mode v2. Advertising signals are always denied
 * here. Analytics cookies are denied by default in the EEA, UK and Switzerland (Google then sends
 * cookieless pings) and allowed elsewhere, and “Essential only” turns them off everywhere.
 * Microsoft Clarity records sessions, so it still loads only after “Allow analytics”.
 */
export function ConsentManager({locale,googleAnalyticsId,clarityId}:{locale:string;googleAnalyticsId:string;clarityId:string}){
 const [choice,setChoice]=useState<Choice|null>(null),[ready,setReady]=useState(false);
 useEffect(()=>{const read=()=>{let next:Choice|null;try{const saved=localStorage.getItem(KEY);next=saved==="all"||saved==="essential"?saved:null;}catch{next="essential";}setChoice(next);updateGoogleConsent(next);setReady(true);};read();window.addEventListener("learnerkits-consent-change",read);return()=>window.removeEventListener("learnerkits-consent-change",read);},[]);
 function choose(value:Choice){try{localStorage.setItem(KEY,value);}catch{/* The in-memory choice still prevents a broken dialog. */}setChoice(value);window.dispatchEvent(new Event("learnerkits-consent-change"));}
 const regions=JSON.stringify(strictRegions);
 return <>
  <Script id="google-consent" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){window.dataLayer.push(arguments)}window.gtag=gtag;
var ads={ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'};
gtag('consent','default',Object.assign({analytics_storage:'denied',region:${regions},wait_for_update:500},ads));
gtag('consent','default',Object.assign({analytics_storage:'granted'},ads));
gtag('set','ads_data_redaction',true);
try{var c=localStorage.getItem('${KEY}');if(c==='all'||c==='essential')gtag('consent','update',{analytics_storage:c==='all'?'granted':'denied'});}catch(e){}
gtag('js',new Date());gtag('config','${googleAnalyticsId}',{allow_google_signals:false,allow_ad_personalization_signals:false});`}</Script>
  <Script async src={`https://www.googletagmanager.com/gtag/js?id=${googleAnalyticsId}`} strategy="afterInteractive"/>
  {choice==="all"&&<Script id="microsoft-clarity" strategy="afterInteractive">{`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src='https://www.clarity.ms/tag/'+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y)})(window,document,'clarity','script','${clarityId}');`}</Script>}
  {ready&&!choice&&<aside className="consentBanner" role="dialog" aria-label="Cookie choices" aria-live="polite"><div><span aria-hidden="true">🍪</span><p><strong>Your privacy, your choice</strong><small>We use necessary storage for language, settings, and lab progress. Google Analytics measures visits; with your permission it may use cookies, and Microsoft Clarity helps us improve LearnerKits.</small></p></div><div className="consentActions"><button onClick={()=>choose("essential")}>Essential only</button><button className="consentAccept" onClick={()=>choose("all")}>Allow analytics</button><a href={`/${locale}/cookies`}>Learn more</a></div></aside>}
 </>;
}

export function CookieSettingsButton(){
 function reopen(){try{const wasAllowed=localStorage.getItem(KEY)==="all";localStorage.removeItem(KEY);if(wasAllowed){window.location.reload();return;}}catch{/* Browser storage controls remain available. */}window.dispatchEvent(new Event("learnerkits-consent-change"));}
 return <button type="button" className="button" onClick={reopen}>Change cookie choices</button>;
}
