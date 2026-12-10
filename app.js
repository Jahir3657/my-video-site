const $ = (id) => document.getElementById(id);
let adminToken = "";
let allVideos = [];

$("year").textContent = new Date().getFullYear();
const esc = (s="") => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function fmtDate(t){return new Date(t).toLocaleDateString("bn-BD",{year:"numeric",month:"short",day:"numeric"});}

async function loadVideos(){
  const box = $("videos");
  try{
    const res = await fetch("/api/videos");
    allVideos = await res.json();
    renderVideos();
  }catch{ box.innerHTML = '<p class="empty">ভিডিও লোড করা যায়নি। পরে আবার চেষ্টা করুন।</p>'; }
}
function renderVideos(){
  const q = $("search").value.trim().toLowerCase();
  const items = allVideos.filter(v => (v.title+" "+(v.description||"")).toLowerCase().includes(q));
  $("videos").innerHTML = items.length ? items.map(v => `
    <article class="video-card">
      <div class="thumb">▶</div>
      <div class="card-body"><h3>${esc(v.title)}</h3>
      <p>${esc(v.description||"কোনো বিবরণ দেওয়া হয়নি।")}</p>
      <div class="date">${fmtDate(v.createdAt)}</div>
      <div class="actions">
        <button class="small watch" data-watch="${esc(v.id)}">▶ দেখুন</button>
        <a class="small download" href="/videos/${encodeURIComponent(v.filename)}" download>↓ ডাউনলোড</a>
      </div></div>
    </article>`).join("") : '<p class="empty">এখনও কোনো ভিডিও নেই। অ্যাডমিন প্যানেল থেকে ভিডিও যোগ করুন।</p>';
  document.querySelectorAll("[data-watch]").forEach(b => b.addEventListener("click", () => playVideo(b.dataset.watch)));
}
function playVideo(id){
  const v = allVideos.find(x => x.id === id); if(!v) return;
  $("playerTitle").textContent = v.title;
  $("playerDescription").textContent = v.description || "";
  $("player").src = "/videos/"+encodeURIComponent(v.filename);
  $("playerModal").classList.remove("hidden");
  $("player").play().catch(()=>{});
}
$("search").addEventListener("input", renderVideos);
$("adminOpen").onclick = () => {$("adminModal").classList.remove("hidden");$("status").textContent="";};
$("adminClose").onclick = () => $("adminModal").classList.add("hidden");
$("playerClose").onclick = closePlayer;
$("playerModal").addEventListener("click",e=>{if(e.target===$("playerModal"))closePlayer();});
function closePlayer(){$("player").pause();$("player").removeAttribute("src");$("player").load();$("playerModal").classList.add("hidden");}
$("login").onclick = async () => {
  const pass = $("password").value;
  const test = await fetch("/api/upload",{method:"POST",headers:{"Authorization":"Bearer "+pass}});
  if(test.status===401){$("status").textContent="পাসওয়ার্ড সঠিক নয়।";return;}
  adminToken = pass; $("loginArea").classList.add("hidden"); $("uploadForm").classList.remove("hidden"); $("status").textContent="লগইন হয়েছে।";
};
$("logout").onclick = () => {adminToken="";$("uploadForm").classList.add("hidden");$("loginArea").classList.remove("hidden");$("password").value="";$("status").textContent="লগআউট হয়েছে।";};
$("uploadForm").onsubmit = async (e) => {
  e.preventDefault(); const form = e.currentTarget; const btn = form.querySelector('button[type="submit"]');
  btn.disabled=true; btn.textContent="আপলোড হচ্ছে...";
  try{
    const fd = new FormData(form);
    const res = await fetch("/api/upload",{method:"POST",headers:{"Authorization":"Bearer "+adminToken},body:fd});
    const data = await res.json();
    if(!res.ok) throw new Error(data.error||"আপলোড ব্যর্থ হয়েছে।");
    $("status").textContent="ভিডিও সফলভাবে আপলোড হয়েছে।";
    form.reset(); await loadVideos();
  }catch(err){$("status").textContent=err.message;}
  finally{btn.disabled=false;btn.textContent="ভিডিও আপলোড করুন";}
};
loadVideos();
