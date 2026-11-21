// 訪問・ボタンの計測（GA4）。流入元は ?src=mail などで区別
// 2026-11-22 追加（小林さん指示）：滞在秒数・どこまで読んだか・どのブロックを見たか・どのボタンを押したか
(function(){
  var GA_ID = "G-7YJV2J75LX";

  // 社内の確認用：?nostat=1 で開いた端末は、以後この端末からの計測を送らない。?nostat=0 で解除。
  try{
    var ns = new URLSearchParams(location.search).get("nostat");
    if(ns === "1") localStorage.setItem("lp_nostat","1");
    if(ns === "0") localStorage.removeItem("lp_nostat");
    if(localStorage.getItem("lp_nostat") === "1"){ window.gtag = function(){}; return; }
  }catch(e){}

  var src = "";
  try{ src = new URLSearchParams(location.search).get("src") || ""; if(src){ sessionStorage.setItem("src", src); } else { src = sessionStorage.getItem("src") || ""; } }catch(e){}
  window.__src = src;
  var s = document.createElement("script"); s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + GA_ID; document.head.appendChild(s);
  window.dataLayer = window.dataLayer || []; function gtag(){ dataLayer.push(arguments); } window.gtag = gtag;
  gtag("js", new Date());
  var cfg = {}; if(src){ cfg.campaign_source = src; cfg.campaign_medium = (src==="mail"?"email":"referral"); }
  gtag("config", GA_ID, cfg);
  function send(n, extra){
    var p = { transport_type: "beacon" };
    if(src) p.src = src;
    if(extra) for(var k in extra) p[k] = extra[k];
    gtag("event", n, p);
  }

  // ① 何秒いたか：画面が表示されている時間だけを数える（アプリ内ブラウザ対策）
  var visibleMs = 0, lastTick = Date.now(), sentStay = {};
  setInterval(function(){
    var now = Date.now();
    if(document.visibilityState === "visible") visibleMs += now - lastTick;
    lastTick = now;
    [3, 10, 30, 60, 120, 180].forEach(function(sec){
      if(!sentStay[sec] && visibleMs >= sec * 1000){ sentStay[sec] = true; send("stay_" + sec + "s"); }
    });
  }, 500);
  document.addEventListener("visibilitychange", function(){ lastTick = Date.now(); });

  // ② どこまで下に読んだか（25・50・75・90％）
  var sentScroll = {};
  window.addEventListener("scroll", function(){
    var h = document.documentElement.scrollHeight - window.innerHeight;
    if(h <= 0) return;
    var pct = (window.scrollY || document.documentElement.scrollTop) / h * 100;
    [25, 50, 75, 90].forEach(function(t){
      if(!sentScroll[t] && pct >= t){ sentScroll[t] = true; send("scroll_" + t, { percent_scrolled: t }); }
    });
  }, { passive: true });

  // ③ どのブロックを見たか：各 <section> が画面のまん中まで来たら1回だけ「sec_番号_id」を送る
  function startSections(){
    if(!("IntersectionObserver" in window)) return;
    var done = {};
    var secs = document.querySelectorAll("section");
    var io = new IntersectionObserver(function(es){
      es.forEach(function(e){
        if(!e.isIntersecting) return;
        var k = e.target.getAttribute("data-seckey");
        if(done[k]) return;
        done[k] = 1; send(k); io.unobserve(e.target);
      });
    }, { rootMargin: "-45% 0px -45% 0px" });
    secs.forEach(function(el, i){
      var id = (el.id || el.getAttribute("data-sec") || el.className.split(" ")[0] || "").replace(/[^A-Za-z0-9_]/g, "_").slice(0, 20);
      var n = ("0" + (i + 1)).slice(-2);
      el.setAttribute("data-seckey", "sec_" + n + (id ? "_" + id : ""));
      io.observe(el);
    });
  }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", startSections); else startSections();

  // ④ どのボタンを押したか
  // 名前の決め方：data-ev があればその名前。なければ行き先で分ける（電話・メール・LINE・フォーム・ページ内の移動先・外部）
  function label(el){ return ((el.innerText || el.textContent || el.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim()).slice(0, 60); }
  document.addEventListener("click", function(e){
    var el = e.target.closest && e.target.closest("a,button,summary,[role=button],input[type=submit]");
    if(!el) return;
    var name = el.getAttribute("data-ev"), h = el.getAttribute("href") || "";
    if(!name){
      if(el.tagName === "A"){
        if(h.indexOf("mailto:") === 0) name = "drama_mail";
        else if(h.indexOf("tel:") === 0) name = "drama_tel";
        else if(h.indexOf("lin.ee/") > -1 || h.indexOf("line.me/") > -1) name = "tap_line";
        else if(h.indexOf("docs.google.com/forms") > -1) name = "tap_gform";
        else if(h.charAt(0) === "#") name = "tap_to_" + (h.slice(1).replace(/[^A-Za-z0-9_]/g, "_").slice(0, 25) || "top");
        else if(/^https?:/.test(h) && h.indexOf(location.host) < 0) name = "tap_outlink";
        else name = "tap_link";
      } else if(el.tagName === "SUMMARY") name = "tap_faq";
      else name = "tap_button";
    }
    send(name, { link_text: label(el), link_url: h.slice(0, 100) });
  }, true);

  // ⑤ 動画の再生（このサイト内の動画ファイル）
  document.addEventListener("play", function(e){ if(e.target.tagName==="VIDEO") send("video_play_" + (e.target.getAttribute("src")||"").replace(/^(\.\.\/)?media\/|\.mp4$/g,"")); }, true);
})();
