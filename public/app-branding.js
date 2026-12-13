// Application chrome uses the exact artwork selected on the Mobile application cards.
// Only known local branding assets are replaced; document attachments stay untouched.
const brands={
 invoice:{icon:'/icons/apps/invoice-v1.webp',files:/^(?:payment-logo-(?:transparent-v\d+|v\d+(?:-\d+|-maskable-\d+)?))\.png$/},
 project:{icon:'/icons/apps/project-v1.webp',files:/^(?:Project_logo|project-logo-mark|favicon-transparent|apple-touch-icon(?:-v\d+)?)\.png$/},
 finance:{icon:'/icons/apps/finance-v1.webp',files:/^(?:finance-logo\.webp|favicon\.png|apple-touch-icon\.png)$/},
 gudang:{icon:'/icons/apps/gudang-v1.webp',files:/^gudang-logo\.webp$/},
 hr:{icon:'/icons/apps/hr-v2.webp',files:/^hr-logo\.webp$/},
 administrasi:{icon:'/icons/apps/administrasi-v2.webp',files:/^admin-logo\.png$/}
};
export function applyAppBranding(html,app){
 const brand=brands[app];if(!brand)return html;
 html=html.replace(/\b(src|href)=(['"])([^'"]+)\2/gi,(whole,attr,quote,url)=>{
  // Require a first-party relative URL, never an external attachment with a similar filename.
  if(/^[a-z]+:|^\/\//i.test(url))return whole;
  const file=url.split(/[?#]/)[0].split('/').pop();
  if(!brand.files.test(file))return whole;
  return attr+'='+quote+brand.icon+quote;
 });
 // Older deployed HR versions still render their app identity as inline SVG/emoji.
 if(app==='hr'){
  html=html.replace(/(<span class="logo">)\s*<svg\b[^>]*>[\s\S]*?<\/svg>/g,'$1<img src="'+brand.icon+'" width="38" height="38" alt="">');
  html=html.replace(/(<div class="side-brand">)\s*<span>(?:[^<]*|<svg\b[^>]*>[\s\S]*?<\/svg>)<\/span>/g,'$1<span><img src="'+brand.icon+'" width="38" height="38" alt=""></span>');
 }
 if(app==='administrasi'){html=html.replace('<div class="side-brand">Administrasi</div>','<div class="side-brand"><img src="'+brand.icon+'" width="38" height="38" alt=""> Administrasi</div>');
  if(html.includes('class="side-brand"'))html=html.replace('</head>','<style id="administrasi-brand-layout">aside .side-brand{display:flex;align-items:center;gap:8px;font-size:20px;margin:0 4px 32px}aside .side-brand img{flex-shrink:0;object-fit:contain}</style></head>');
 }
 return html;
}
