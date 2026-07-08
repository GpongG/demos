import{r as b,m as z,d as te,c as ne,p as se,s as ae,a as d,b as t,e as oe,w as re,t as r,u as B,l as E,f as p,F as q,i as k,g as Q,v as X,A as le,j as ie,o as u,k as N,_ as de}from"./index-CH-rw1ql.js";let Y=0;function ue(){return`bridge_${Date.now()}_${++Y}`}function G(){return`_cb_${Date.now()}_${++Y}`}function Z(v){try{return JSON.parse(v)}catch{return console.warn("[JSBridge] JSON 解析失败:",v),null}}function ce(){if(typeof window>"u")return"browser";const v=window.webkit;if(v&&v.messageHandlers&&typeof v.messageHandlers=="object")return"ios";if(window.wx&&typeof window.wx=="object")return"wechat";const l=navigator.userAgent.toLowerCase();return l.includes("android")||l.includes("adr")?"android":l.includes("iphone")||l.includes("ipad")||l.includes("ipod")?"ios":"browser"}function ve(v){return{messageHandlers:!!(window.webkit&&window.webkit.messageHandlers&&typeof window.webkit.messageHandlers=="object"),javascriptInterface:!!window[v],urlScheme:!0,prompt:typeof window.prompt=="function"}}function me(v,l){return v==="ios"&&l.messageHandlers?"messageHandlers":v==="android"&&l.javascriptInterface?"javascriptInterface":l.messageHandlers?"messageHandlers":l.javascriptInterface?"javascriptInterface":v==="browser"?"browser":"urlScheme"}function ge(v){const l=document.createElement("iframe");l.src=v,l.style.display="none",document.body.appendChild(l),requestAnimationFrame(()=>{document.body.removeChild(l)})}function pe(v={}){const{androidBridgeName:l="NativeBridge",urlSchemePrefix:c="jsbridge",timeout:V=3e4,enableBrowserMock:O=!1}=v,$=ce(),w=ve(l),I=b(v.strategy??me($,w)),h=b("ready"),f=b([]),m=new Map,_=new Map;function C(){window.addEventListener("_bridge_callback",a=>{const{callbackId:s,result:e,error:i}=a.detail||{};if(!s)return;const n=m.get(s);n&&(clearTimeout(n.timer),m.delete(s),i?n.reject(new Error(i)):n.resolve(e))})}C();const D=50;function R(a){f.value.unshift(a),f.value.length>D&&f.value.pop()}function L(a,s){const e=f.value.find(i=>i.id===a);e&&Object.assign(e,s)}function H(a,s,e){return new Promise((i,n)=>{const o=setTimeout(()=>{m.delete(e),n(new Error(`[JSBridge] Native 调用超时: ${a} (${V}ms)`))},V);m.set(e,{resolve:i,reject:n,timer:o,method:a});try{window.webkit.messageHandlers[a].postMessage({...s??{},_callbackId:e})}catch(g){clearTimeout(o),m.delete(e),n(new Error(`[JSBridge] messageHandlers 调用失败 [${a}]: ${g}`))}})}function S(a,s){return new Promise((e,i)=>{try{const n=window[l];if(!n||typeof n.call!="function"){i(new Error(`[JSBridge] Android 桥接对象未找到: window.${l}.call`));return}const o=n.call(a,JSON.stringify(s??{}));if(typeof o=="string"){const g=Z(o);e(g)}else e(o)}catch(n){i(new Error(`[JSBridge] @JavascriptInterface 调用失败 [${a}]: ${n}`))}})}function A(a,s,e){return new Promise((i,n)=>{const o=setTimeout(()=>{m.delete(e),n(new Error(`[JSBridge] URL Scheme 调用超时: ${a} (${V}ms)`))},V);m.set(e,{resolve:i,reject:n,timer:o,method:a});try{const g=encodeURIComponent(JSON.stringify(s??{})),ee=`${c}://${a}/${g}?_cb=${e}`;ge(ee)}catch(g){clearTimeout(o),m.delete(e),n(new Error(`[JSBridge] URL Scheme 调用失败 [${a}]: ${g}`))}})}function j(a,s){return new Promise((e,i)=>{try{const n=JSON.stringify({method:a,params:s??{},_callbackId:G()}),o=window.prompt(n);if(o===null){i(new Error(`[JSBridge] prompt 被取消或未拦截 [${a}]`));return}const g=Z(o);e(g)}catch(n){i(new Error(`[JSBridge] prompt 调用失败 [${a}]: ${n}`))}})}function P(a,s){return new Promise((e,i)=>{const n=["[JSBridge] 当前运行在浏览器环境，无法调用真实 Native 接口。",`  方法: ${a}`,`  参数: ${JSON.stringify(s)}`,"  请使用真机或模拟器在 WebView 中测试。","","  ├─ iOS 集成: WKUserContentController addScriptMessageHandler","  ├─ Android 集成: WebView addJavascriptInterface","  ├─ URL Scheme: WKNavigationDelegate / shouldOverrideUrlLoading","  └─ prompt: WebChromeClient onJsPrompt"].join(`
`);console.warn(n),O?(console.warn("[JSBridge] enableBrowserMock=true，返回模拟数据"),e({_mock:!0,_message:"浏览器模拟模式 — 该方法应在 WebView 中真实调用",method:a,params:s,environment:"browser"})):i(new Error(`[JSBridge] 浏览器环境无法调用 Native 方法: ${a}。${n}`))})}async function M(a,s){const e=I.value,i=Date.now(),n={id:ue(),method:a,params:s,strategy:e,status:"pending",timestamp:new Date};R(n),h.value="initializing";try{let o;switch(e){case"messageHandlers":{const g=G();o=await H(a,s,g);break}case"javascriptInterface":{o=await S(a,s);break}case"urlScheme":{const g=G();o=await A(a,s,g);break}case"prompt":{o=await j(a,s);break}case"browser":default:{o=await P(a,s);break}}return L(n.id,{status:"success",result:o,duration:Date.now()-i}),h.value="ready",o}catch(o){throw L(n.id,{status:"error",error:o.message,duration:Date.now()-i}),h.value="error",o}}function U(a,s){_.has(a)||_.set(a,new Set),_.get(a).add(s);const e=i=>{s(i.detail??i.detail)};s._nativeHandler=e,window.addEventListener(a,e)}function J(a,s){const e=_.get(a);e&&(e.delete(s),e.size===0&&_.delete(a));const i=s._nativeHandler;i&&(window.removeEventListener(a,i),delete s._nativeHandler)}function y(a,s){typeof window>"u"||(window[a]=e=>{try{return s(e)}catch(i){return console.error(`[JSBridge] Handler 执行错误 [${a}]:`,i),{error:`Handler execution failed: ${i}`}}})}function T(a){typeof window>"u"||delete window[a]}function x(a){I.value=a,console.info(`[JSBridge] 桥接策略已切换为: ${a}`)}function K(){return{environment:$,strategy:I.value,userAgent:navigator.userAgent,platform:navigator.platform,availableStrategies:{...w},androidBridgeName:$==="android"?l:void 0,urlSchemePrefix:c}}function W(){f.value=[]}function F(){return[{value:"messageHandlers",label:"messageHandlers (iOS WKWebView)",available:w.messageHandlers},{value:"javascriptInterface",label:`@JavascriptInterface (window.${l})`,available:w.javascriptInterface},{value:"urlScheme",label:`URL Scheme (${c}://)`,available:!0},{value:"prompt",label:"prompt 拦截",available:w.prompt},{value:"browser",label:"浏览器降级模式",available:$==="browser"}]}return{strategy:z(I),status:z(h),callLog:z(f),call:M,on:U,off:J,registerHandler:y,unregisterHandler:T,setStrategy:x,getEnvironmentInfo:K,getStrategies:F,clearLogs:W}}const be={class:"container demo"},fe={class:"demo-header"},we={class:"env-bar"},he={class:"env-item"},_e={class:"env-icon"},Se={class:"env-info"},ye={class:"env-value"},qe={class:"env-item"},ke={class:"env-info"},Ce={class:"env-value"},Je={class:"env-item"},He={class:"env-info"},Ne={class:"env-value"},Ve={key:0,class:"browser-notice"},$e={class:"panel"},Ie={class:"strategy-grid"},Be=["onClick"],We={class:"strategy-header"},Ee={class:"strategy-name"},Le={class:"strategy-status"},Oe={class:"panel env-details"},De={class:"env-details-content"},Re={class:"detail-row"},Ae={class:"detail-value ua"},je={class:"detail-row"},Pe={class:"detail-value"},Me={class:"detail-label"},Ue={class:"tabs"},Te=["onClick"],xe={key:1,class:"tab-content"},Ke={class:"panel call-panel"},Fe={class:"panel-desc"},ze={class:"preset-section"},Ge={class:"preset-grid"},Qe=["onClick"],Xe={class:"preset-name"},Ze={class:"preset-method"},Ye={class:"call-form"},et={class:"form-row"},tt={class:"form-row"},nt=["disabled"],st={key:0,class:"result-box success"},at={key:1,class:"result-box error"},ot={key:2,class:"tab-content"},rt={class:"panel event-panel"},lt={class:"event-grid"},it={class:"event-header"},dt={class:"event-name"},ut={class:"event-desc"},ct={class:"event-data"},vt={class:"event-actions"},mt=["disabled","onClick"],gt=["disabled","onClick"],pt=["disabled","onClick"],bt={class:"log-section"},ft={class:"log-list"},wt={key:0,class:"empty"},ht={class:"log-time"},_t={class:"log-type"},St={class:"log-data"},yt={key:3,class:"tab-content"},qt={class:"panel handler-panel"},kt={class:"handler-grid"},Ct={class:"handler-header"},Jt={class:"handler-name"},Ht={class:"handler-desc"},Nt={class:"handler-params"},Vt={class:"handler-actions"},$t=["disabled","onClick"],It=["disabled","onClick"],Bt=["disabled","onClick"],Wt={key:0,class:"native-call-hint"},Et={class:"log-section"},Lt={class:"log-list"},Ot={key:0,class:"empty"},Dt={class:"log-time"},Rt={class:"log-handler"},At={class:"log-data"},jt={class:"panel"},Pt={class:"call-log-header"},Mt={class:"log-list call-log"},Ut={key:0,class:"empty"},Tt={class:"log-time"},xt={class:"log-strategy"},Kt={class:"log-method"},Ft={key:0,class:"log-duration"},zt=te({__name:"Demo",setup(v){const l=pe({androidBridgeName:"NativeBridge",urlSchemePrefix:"jsbridge",enableBrowserMock:!0,timeout:3e4}),c=ne(()=>l.getEnvironmentInfo()),V={ios:"iOS WKWebView",android:"Android WebView",wechat:"微信浏览器",browser:"浏览器 (降级)"},O={ios:"🍎",android:"🤖",wechat:"💬",browser:"🌐"},$={messageHandlers:"window.webkit.messageHandlers",javascriptInterface:"@JavascriptInterface",urlScheme:"URL Scheme",prompt:"prompt 拦截",browser:"浏览器降级"},w=b("call"),I=[{key:"call",label:"📞 JS → Native Call",desc:"调用 Native 方法"},{key:"event",label:"📩 Native → JS Event",desc:"监听 Native 事件"},{key:"handler",label:"🔗 Handler 注册",desc:"供 Native 调用"}],h=b("getDeviceInfo"),f=b("{}"),m=b(""),_=b(!1),C=b(""),D=[{name:"getDeviceInfo",label:"获取设备信息",params:"{}",desc:"获取设备型号、系统版本"},{name:"showToast",label:"显示 Toast",params:'{"message":"Hello JSBridge!","duration":2000}',desc:"调用 Native Toast 提示"},{name:"getLocation",label:"获取位置",params:"{}",desc:"调用 Native GPS"},{name:"scanQRCode",label:"扫码",params:"{}",desc:"调用 Native 相机扫码"},{name:"setClipboard",label:"写入剪贴板",params:'{"text":"来自 H5 的内容"}',desc:"复制到系统剪贴板"}];function R(s){h.value=s.name,f.value=s.params,m.value="",C.value=""}async function L(){m.value="",C.value="",_.value=!0;let s={};try{s=f.value.trim()?JSON.parse(f.value):{}}catch{C.value="❌ 参数 JSON 格式错误，请检查",_.value=!1;return}try{const e=await l.call(h.value,s);m.value=JSON.stringify(e,null,2)}catch(e){C.value=`❌ ${e.message}`}finally{_.value=!1}}const H=b([]),S=b(new Set),A=[{name:"appState",desc:"App 前后台切换",data:'{ state: "background"|"foreground" }'},{name:"networkChange",desc:"网络状态变化",data:'{ type: "wifi"|"4g"|"5g", isConnected: bool }'},{name:"batteryStatus",desc:"电量变化",data:"{ level: 0-100, isCharging: bool }"},{name:"backButton",desc:"物理返回键",data:'{ source: "android"|"ios" }'}];function j(s){S.value.has(s)||(l.on(s,e=>{H.value.unshift({type:s,data:e,time:new Date}),H.value.length>20&&H.value.pop()}),S.value.add(s))}function P(s){S.value.delete(s)}function M(s){const e={appState:{state:Math.random()>.5?"background":"foreground"},networkChange:{type:["wifi","4g","5g"][Math.floor(Math.random()*3)],isConnected:!0},batteryStatus:{level:Math.floor(Math.random()*100),isCharging:Math.random()>.7},backButton:{source:Math.random()>.5?"android":"ios"}};window.dispatchEvent(new CustomEvent(s,{detail:e[s]||{}}))}const U=[{name:"onShareResult",desc:"分享结果回调",params:"{ success: bool, platform: string }"},{name:"onScanResult",desc:"扫码结果回调",params:"{ result: string, format: string }"},{name:"onPhotoSelected",desc:"相册选择回调",params:"{ uri: string, width: number, height: number }"},{name:"onPaymentResult",desc:"支付结果回调",params:"{ success: bool, orderId: string, amount: number }"}],J=b([]),y=b(new Set);function T(s){y.value.has(s)||(l.registerHandler(s,e=>(J.value.unshift({name:s,params:e,time:new Date}),J.value.length>20&&J.value.pop(),{handled:!0,timestamp:Date.now()})),y.value.add(s))}function x(s){l.unregisterHandler(s),y.value.delete(s)}function K(s){const e={onShareResult:{success:!0,platform:"WeChat",message:"分享成功"},onScanResult:{result:`PROD_${Math.random().toString(36).slice(2,8).toUpperCase()}`,format:"QR_CODE"},onPhotoSelected:{uri:"file:///storage/image.jpg",width:1920,height:1080,size:2048e3},onPaymentResult:{success:Math.random()>.3,orderId:`ORD${Date.now()}`,amount:parseFloat((Math.random()*1e3).toFixed(2)),message:"支付成功"}},i=window[s];typeof i=="function"?i(e[s]||{}):J.value.unshift({name:s,params:{error:`Handler "${s}" 未注册`},time:new Date})}function W(s){return s.toLocaleTimeString("zh-CN",{hour12:!1})}function F(s){const e=c.value;return s==="messageHandlers"?e.availableStrategies.messageHandlers?"success":"error":s==="javascriptInterface"?e.availableStrategies.javascriptInterface?"success":"error":s==="urlScheme"?"success":s==="prompt"?e.availableStrategies.prompt?"success":"error":s==="browser"&&e.environment==="browser"?"success":"error"}function a(s){const e=F(s);return s==="browser"&&e==="success"?"当前环境":e==="success"?"接口可用":"接口不可用"}return se(()=>{console.info("[JSBridge Demo] 页面已加载，环境:",c.value.environment,"策略:",c.value.strategy),console.info("[JSBridge Demo] 可用策略:",c.value.availableStrategies)}),ae(()=>{S.value.forEach(s=>{l.off(s,()=>{})}),y.value.forEach(s=>{l.unregisterHandler(s)})}),(s,e)=>{const i=ie("router-link");return u(),d("div",be,[t("header",fe,[oe(i,{to:"/",class:"back"},{default:re(()=>e[3]||(e[3]=[E("← 返回")])),_:1}),e[4]||(e[4]=t("h1",null,"JSBridge 真实通信",-1))]),t("div",we,[t("div",he,[t("span",_e,r(O[c.value.environment]||"🌐"),1),t("div",Se,[e[5]||(e[5]=t("span",{class:"env-label"},"运行环境",-1)),t("span",ye,r(V[c.value.environment]||c.value.environment),1)])]),t("div",qe,[e[7]||(e[7]=t("span",{class:"env-icon"},"🔌",-1)),t("div",ke,[e[6]||(e[6]=t("span",{class:"env-label"},"桥接策略",-1)),t("span",Ce,r($[c.value.strategy]||c.value.strategy),1)])]),t("div",Je,[e[9]||(e[9]=t("span",{class:"env-icon"},"📋",-1)),t("div",He,[e[8]||(e[8]=t("span",{class:"env-label"},"调用记录",-1)),t("span",Ne,r(B(l).callLog.value.length)+" 条",1)])])]),c.value.environment==="browser"?(u(),d("div",Ve,e[10]||(e[10]=[t("span",{class:"notice-icon"},"⚠️",-1),t("div",{class:"notice-text"},[t("strong",null,"当前运行在浏览器环境"),E("，无法调用真实 Native 接口。 Demo 使用"),t("strong",null,"模拟模式"),E("展示 JSBridge 的调用流程。 请在真机或模拟器的 WebView 中测试真实桥接。 ")],-1)]))):p("",!0),t("section",$e,[e[11]||(e[11]=t("h3",null,"桥接策略选择器",-1)),e[12]||(e[12]=t("p",{class:"panel-desc"},"自动检测可用策略，也可手动切换以测试不同桥接方案",-1)),t("div",Ie,[(u(!0),d(q,null,k(B(l).getStrategies(),n=>(u(),d("button",{key:n.value,class:N(["strategy-card",{active:c.value.strategy===n.value,available:n.available,unavailable:!n.available}]),onClick:o=>B(l).setStrategy(n.value)},[t("div",We,[t("span",Ee,r(n.label),1),t("span",{class:N(["strategy-badge",n.available?"ok":"no"])},r(n.available?"✓":"✗"),3)]),t("span",Le,r(a(n.value)),1)],10,Be))),128))])]),t("details",Oe,[e[15]||(e[15]=t("summary",{class:"env-details-summary"},"📋 查看详细环境信息",-1)),t("div",De,[t("div",Re,[e[13]||(e[13]=t("span",{class:"detail-label"},"User-Agent",-1)),t("code",Ae,r(c.value.userAgent),1)]),t("div",je,[e[14]||(e[14]=t("span",{class:"detail-label"},"平台",-1)),t("code",Pe,r(c.value.platform),1)]),(u(!0),d(q,null,k(c.value.availableStrategies,(n,o)=>(u(),d("div",{key:o,class:"detail-row"},[t("span",Me,"策略: "+r(o),1),t("code",{class:N(["detail-value",n?"success":"error"])},r(n?"✅ 可用":"❌ 不可用"),3)]))),128))])]),t("div",Ue,[(u(),d(q,null,k(I,n=>t("button",{key:n.key,class:N(["tab-btn",{active:w.value===n.key}]),onClick:o=>w.value=n.key},[E(r(n.label)+" ",1),t("small",null,r(n.desc),1)],10,Te)),64))]),w.value==="call"?(u(),d("div",xe,[t("section",Ke,[e[22]||(e[22]=t("h3",null,"📞 JS → Native 方法调用",-1)),t("p",Fe,[e[16]||(e[16]=E("填写方法名和参数，调用 Native 能力。当前策略: ")),t("code",null,r(c.value.strategy),1)]),t("div",ze,[e[17]||(e[17]=t("p",{class:"section-label"},"快速选择预设方法：",-1)),t("div",Ge,[(u(),d(q,null,k(D,n=>t("button",{key:n.name,class:N(["preset-btn",{selected:h.value===n.name}]),onClick:o=>R(n)},[t("span",Xe,r(n.label),1),t("code",Ze,r(n.name),1)],10,Qe)),64))])]),t("div",Ye,[t("div",et,[e[18]||(e[18]=t("label",null,"方法名",-1)),Q(t("input",{"onUpdate:modelValue":e[0]||(e[0]=n=>h.value=n),type:"text",placeholder:"getDeviceInfo",class:"input mono"},null,512),[[X,h.value]])]),t("div",tt,[e[19]||(e[19]=t("label",null,"参数 (JSON)",-1)),Q(t("textarea",{"onUpdate:modelValue":e[1]||(e[1]=n=>f.value=n),rows:"3",placeholder:'{"key": "value"}',class:"input mono"},null,512),[[X,f.value]])]),t("button",{class:"btn btn-call",disabled:_.value,onClick:L},r(_.value?"调用中...":`🚀 调用 ${h.value}`),9,nt)]),m.value?(u(),d("div",st,[e[20]||(e[20]=t("p",{class:"result-label"},"✅ 调用成功",-1)),t("pre",null,r(m.value),1)])):p("",!0),C.value?(u(),d("div",at,[e[21]||(e[21]=t("p",{class:"result-label"},"❌ 调用失败",-1)),t("pre",null,r(C.value),1)])):p("",!0)])])):p("",!0),w.value==="event"?(u(),d("div",ot,[t("section",rt,[e[25]||(e[25]=t("h3",null,"📩 Native → JS 事件监听",-1)),e[26]||(e[26]=t("p",{class:"panel-desc"},'注册事件监听器，接收 Native 侧推送的事件。点击"模拟派发"可在浏览器中测试。',-1)),t("div",lt,[(u(),d(q,null,k(A,n=>t("div",{key:n.name,class:"event-card"},[t("div",it,[t("code",dt,r(n.name),1),t("span",ut,r(n.desc),1)]),t("div",ct,[e[23]||(e[23]=t("span",{class:"data-label"},"数据格式:",-1)),t("code",null,r(n.data),1)]),t("div",vt,[t("button",{class:"btn btn-sm btn-primary",disabled:S.value.has(n.name),onClick:o=>j(n.name)},r(S.value.has(n.name)?"✅ 已监听":"注册监听"),9,mt),t("button",{class:"btn btn-sm btn-danger",disabled:!S.value.has(n.name),onClick:o=>P(n.name)}," 取消监听 ",8,gt),c.value.environment==="browser"?(u(),d("button",{key:0,class:"btn btn-sm btn-ghost",disabled:!S.value.has(n.name),onClick:o=>M(n.name)}," 模拟派发 ",8,pt)):p("",!0)])])),64))]),t("div",bt,[e[24]||(e[24]=t("h4",null,"事件日志",-1)),t("div",ft,[H.value.length===0?(u(),d("div",wt,"暂无事件，请先注册监听")):p("",!0),(u(!0),d(q,null,k(H.value,(n,o)=>(u(),d("div",{key:o,class:"log-item"},[t("span",ht,r(W(n.time)),1),t("span",_t,r(n.type),1),t("code",St,r(JSON.stringify(n.data)),1)]))),128))])])])])):p("",!0),w.value==="handler"?(u(),d("div",yt,[t("section",qt,[e[30]||(e[30]=t("h3",null,"🔗 Handler 注册（Native → JS）",-1)),e[31]||(e[31]=t("p",{class:"panel-desc"},"注册具名 Handler，供 Native 端通过 evaluateJavascript 主动调用。",-1)),t("div",kt,[(u(),d(q,null,k(U,n=>t("div",{key:n.name,class:"handler-card"},[t("div",Ct,[t("code",Jt,r(n.name),1),t("span",Ht,r(n.desc),1)]),t("div",Nt,[e[27]||(e[27]=t("span",{class:"data-label"},"参数格式:",-1)),t("code",null,r(n.params),1)]),t("div",Vt,[t("button",{class:"btn btn-sm btn-primary",disabled:y.value.has(n.name),onClick:o=>T(n.name)},r(y.value.has(n.name)?"✅ 已注册":"注册 Handler"),9,$t),t("button",{class:"btn btn-sm btn-danger",disabled:!y.value.has(n.name),onClick:o=>x(n.name)}," 取消注册 ",8,It),c.value.environment==="browser"?(u(),d("button",{key:0,class:"btn btn-sm btn-ghost",disabled:!y.value.has(n.name),onClick:o=>K(n.name)}," 模拟 Native 调用 ",8,Bt)):p("",!0)]),c.value.environment==="browser"?(u(),d("div",Wt,[t("code",null,"window."+r(n.name)+"(params)",1)])):p("",!0)])),64))]),t("div",Et,[e[29]||(e[29]=t("h4",null,"Handler 调用日志",-1)),t("div",Lt,[J.value.length===0?(u(),d("div",Ot,"暂无调用，请先注册 Handler")):p("",!0),(u(!0),d(q,null,k(J.value,(n,o)=>(u(),d("div",{key:o,class:"log-item"},[t("span",Dt,r(W(n.time)),1),e[28]||(e[28]=t("span",{class:"log-type handler-call"},"Handler",-1)),t("span",Rt,r(n.name),1),t("code",At,r(JSON.stringify(n.params)),1)]))),128))])])])])):p("",!0),t("section",jt,[t("div",Pt,[e[32]||(e[32]=t("h3",null,"📋 调用记录",-1)),t("button",{class:"btn btn-sm btn-ghost",onClick:e[2]||(e[2]=n=>B(l).clearLogs())},"清空")]),t("div",Mt,[B(l).callLog.value.length===0?(u(),d("div",Ut,"暂无调用记录")):p("",!0),(u(!0),d(q,null,k(B(l).callLog.value,(n,o)=>(u(),d("div",{key:o,class:N(["log-item call-item",n.status])},[t("span",Tt,r(W(n.timestamp)),1),t("span",{class:N(["log-badge",n.status])},r(n.status==="pending"?"...":n.status==="success"?"✓":"✗"),3),t("span",xt,r(n.strategy),1),t("span",Kt,r(n.method),1),n.duration?(u(),d("span",Ft,r(n.duration)+"ms",1)):p("",!0)],2))),128))])]),e[33]||(e[33]=le(`<details class="panel integration-guide" data-v-8bc53709><summary class="guide-summary" data-v-8bc53709>📖 集成指南 — iOS / Android 端配置代码</summary><div class="guide-content" data-v-8bc53709><div class="guide-section" data-v-8bc53709><h4 data-v-8bc53709>🍎 iOS WKWebView 集成 (Swift)</h4><pre class="code-block swift" data-v-8bc53709>// 1. 创建 WKWebView 配置
let config = WKWebViewConfiguration()
let controller = WKUserContentController()

// 2. 注册所有需要接收 JS 消息的 Handler
//    JS 端通过 window.webkit.messageHandlers[method].postMessage(params) 调用
controller.add(self, name: &quot;getDeviceInfo&quot;)
controller.add(self, name: &quot;showToast&quot;)
controller.add(self, name: &quot;getLocation&quot;)
controller.add(self, name: &quot;scanQRCode&quot;)
// ... 按需注册

config.userContentController = controller
let webView = WKWebView(frame: .zero, configuration: config)

// 3. 实现 WKScriptMessageHandler 协议
extension ViewController: WKScriptMessageHandler {
    func userContentController(_ controller: WKUserContentController,
                               didReceive message: WKScriptMessage) {
        let method = message.name
        let body = message.body as? [String: Any]
        let callbackId = body?[&quot;_callbackId&quot;] as? String ?? &quot;&quot;

        switch method {
        case &quot;getDeviceInfo&quot;:
            let result = [&quot;platform&quot;: &quot;iOS&quot;, &quot;systemVersion&quot;: UIDevice.current.systemVersion]
            // 回调 JS
            let js = &quot;window.dispatchEvent(new CustomEvent(&#39;_bridge_callback&#39;, { detail: { callbackId: &#39;\\(callbackId)&#39;, result: \\(result) } }))&quot;
            webView.evaluateJavaScript(js, completionHandler: nil)
        default:
            break
        }
    }
}

// 4. Native → JS 事件推送
let eventData = [&quot;state&quot;: &quot;background&quot;]
let js = &quot;window.dispatchEvent(new CustomEvent(&#39;appState&#39;, { detail: \\(eventData) }))&quot;
webView.evaluateJavaScript(js, completionHandler: nil)

// 5. Native 调用 JS Handler
let handlerParams = &quot;{\\&quot;success\\&quot;:true,\\&quot;platform\\&quot;:\\&quot;WeChat\\&quot;}&quot;
webView.evaluateJavaScript(&quot;window.onShareResult(\\(handlerParams))&quot;, completionHandler: nil)</pre></div><div class="guide-section" data-v-8bc53709><h4 data-v-8bc53709>🤖 Android WebView 集成 (Kotlin)</h4><pre class="code-block kotlin" data-v-8bc53709>class MainActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val webView = WebView(this)
        webView.settings.javaScriptEnabled = true

        // 1. 注入 @JavascriptInterface 桥接对象
        //    JS 端通过 window.NativeBridge.call(method, params) 调用
        webView.addJavascriptInterface(JsBridge(), &quot;NativeBridge&quot;)

        // URL Scheme 拦截
        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?, request: WebResourceRequest?
            ): Boolean {
                val url = request?.url?.toString() ?: return false
                if (url.startsWith(&quot;jsbridge://&quot;)) {
                    // 解析 URL: jsbridge://method/encodedParams?_cb=callbackId
                    val method = url.substringAfter(&quot;://&quot;).substringBefore(&quot;/&quot;)
                    val params = url.substringAfter(&quot;/&quot;).substringBefore(&quot;?&quot;)
                    val callbackId = url.substringAfter(&quot;_cb=&quot;)
                    // 处理逻辑...
                    // 回调: webView.evaluateJavascript(...)
                    return true
                }
                return false
            }
        }

        // prompt 拦截（可选，兼容旧版）
        webView.webChromeClient = object : WebChromeClient() {
            override fun onJsPrompt(
                view: WebView?,
                url: String?,
                message: String?,
                defaultValue: String?,
                result: JsResult?
            ): Boolean {
                // 解析 message JSON，执行逻辑，返回结果
                result?.confirm(&quot;{\\&quot;result\\&quot;:\\&quot;ok\\&quot;}&quot;)
                return true
            }
        }
    }
}

/** @JavascriptInterface 桥接对象 */
class JsBridge {
    @JavascriptInterface
    fun call(method: String, params: String): String {
        return when (method) {
            &quot;getDeviceInfo&quot; -&gt; {
                val info = mapOf(&quot;platform&quot; to &quot;Android&quot;, &quot;osVersion&quot; to Build.VERSION.RELEASE)
                JSONObject(info).toString()
            }
            &quot;showToast&quot; -&gt; {
                runOnUiThread {
                    Toast.makeText(context, params, Toast.LENGTH_SHORT).show()
                }
                &quot;{\\&quot;success\\&quot;:true}&quot;
            }
            else -&gt; &quot;{\\&quot;error\\&quot;:\\&quot;unknown method: $method\\&quot;}&quot;
        }
    }
}

// Native → JS 事件推送
val js = &quot;window.dispatchEvent(new CustomEvent(&#39;appState&#39;, { detail: { state: &#39;background&#39; } }))&quot;
webView.evaluateJavascript(js, null)

// Native 调用 JS Handler
val handlerParams = &quot;{\\&quot;success\\&quot;:true,\\&quot;platform\\&quot;:\\&quot;WeChat\\&quot;}&quot;
webView.evaluateJavascript(&quot;window.onShareResult($handlerParams)&quot;, null)</pre></div><div class="guide-section" data-v-8bc53709><h4 data-v-8bc53709>🔗 URL Scheme 拦截（通用方案）</h4><pre class="code-block" data-v-8bc53709>// iOS: WKNavigationDelegate
func webView(_ webView: WKWebView,
             decidePolicyFor navigationAction: WKNavigationAction,
             decisionHandler: @escaping (WKNavigationActionPolicy) -&gt; Void) {
    if let url = navigationAction.request.url,
       url.scheme == &quot;jsbridge&quot; {
        let method = url.host ?? &quot;&quot;
        let params = url.lastPathComponent
        let callbackId = url.queryParameters?[&quot;_cb&quot;] ?? &quot;&quot;
        // 处理逻辑...
        decisionHandler(.cancel)
        return
    }
    decisionHandler(.allow)
}

// Android: WebViewClient.shouldOverrideUrlLoading
override fun shouldOverrideUrlLoading(
    view: WebView?, request: WebResourceRequest?
): Boolean {
    val url = request?.url?.toString() ?: return false
    if (url.startsWith(&quot;jsbridge://&quot;)) {
        // 解析并处理...
        return true  // 拦截
    }
    return false
}</pre></div></div></details>`,1))])}}}),Qt=de(zt,[["__scopeId","data-v-8bc53709"]]);export{Qt as default};
