export function loginPage(salt) {
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#124f43">
<title>邮箱登录 · 拾键 KeyStep</title>
<link rel="icon" href="/favicon.svg">
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100svh;display:grid;place-items:center;padding:24px 16px;background:#f4f6f1;color:#182f28;font:15px/1.55 system-ui,"Microsoft YaHei",sans-serif}
main{width:min(100%,420px);background:white;border:1px solid #dce5dd;border-radius:24px;box-shadow:0 12px 50px #203f3110;overflow:hidden}
header{display:flex;align-items:center;gap:10px;padding:26px 32px;color:#fff;background:linear-gradient(110deg,#103d32,#17604d);position:relative;overflow:hidden}
strong{font-size:21px;letter-spacing:1px}strong span{font:600 20px Georgia;letter-spacing:-.5px}
.keys{position:absolute;right:-4px;top:-10px;display:flex;gap:2px;transform:rotate(12deg)}
.keys i{background:#fffcf0;width:20px;height:86px;border-radius:0 0 4px 4px;position:relative}
.keys i:not(:nth-child(3)):not(:nth-child(7))::after{content:"";position:absolute;width:12px;height:56px;right:-7px;z-index:1;background:#182f28;border-radius:0 0 2px 2px}
form{padding:26px 32px 30px}h1{font-size:24px;margin:0 0 6px}
p{font-size:14px;color:#536a60;margin:0}
label{display:block;font-weight:550;margin:18px 0 6px;font-size:14px}
input,button{font:inherit;color:inherit}
.field,button{display:block;width:100%;padding:11px 13px;border:1px solid #bdcfc4;background:#fdfefc;border-radius:11px;font-size:16px}
.remember{display:flex;align-items:center;gap:8px;color:#475d54;font-weight:400;cursor:pointer}
.remember input{width:16px;height:16px;margin:0;accent-color:#11634f}
button{background:#11634f;color:#fff;cursor:pointer;border:none;font-weight:650;margin-top:20px}
button:hover{background:#0b503e}button:disabled{opacity:.7;cursor:wait}
:focus-visible{outline:3px solid #8bc9af;outline-offset:2px}
[role=alert]:not(:empty){color:#aa342e;margin-top:14px}
small{display:block;text-align:center;color:#65736c;margin-top:16px}
@media(max-width:400px){form,header{padding:22px}.keys{right:-40px}}
</style>
<script type="module" src="/account.js"></script>
</head>
<body>
<main>
<header><img src="/favicon.svg" alt="" width="38" height="38"><strong>拾键 <span>KeyStep</span></strong>
<div class="keys" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div></header>
<form id="login" method="post" data-salt="${salt}">
<h1>登录练琴室</h1><p>在手机和电脑间同步课程、成绩和练琴时长。</p>
<label for="email">邮箱</label>
<input class="field" id="email" type="email" maxlength="254" autocomplete="username" autocapitalize="off" required>
<label for="password">密码</label>
<input class="field" id="password" type="password" maxlength="256" autocomplete="current-password" required>
<label class="remember"><input id="remember" type="checkbox">在这台设备上保持登录 30 天</label>
<p role="alert"></p><noscript>请启用 JavaScript 后登录。</noscript>
<button type="submit" disabled>进入练琴室</button>
<small>仅限私人账号登录 · 默认 8 小时后需重新登录</small>
</form></main></body></html>`
}
