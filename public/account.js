// Shared by the interactive provisioning tool and the browser login form.
// The Worker receives only a site-specific proof, over HTTPS.
export async function proofFor(email, password, salt) {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      iterations: 600000,
      salt: enc.encode('keystep:v1:' + salt + ':' + email.trim().toLowerCase()),
    },
    key,
    256
  )
  return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, '0')).join('')
}

function attachLogin(form) {
  const button = form.querySelector('button')
  const message = form.querySelector('[role=alert]')
  const { email, password, remember } = form.elements
  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    if (button.disabled) return
    button.disabled = true
    message.textContent = ''
    button.textContent = '正在登录…'
    const username = email.value.trim().toLowerCase()
    try {
      const proof = await proofFor(username, password.value, form.dataset.salt)
      const response = await fetch('/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: username, proof, remember: remember.checked }),
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(15000),
      })
      if (response.ok) {
        password.value = ''
        location.replace('/')
        return
      }
      if (response.status === 401) {
        message.textContent = '邮箱或密码不正确，请重新输入。'
        password.select()
      } else if (response.status === 429) {
        message.textContent = '尝试次数过多，请稍后再试。'
      } else throw new Error()
    } catch {
      message.textContent = '暂时无法登录，请检查网络并刷新重试。'
    }
    button.disabled = false
    button.textContent = '进入练琴室'
  })
  button.disabled = false
}

if (typeof document !== 'undefined') attachLogin(document.getElementById('login'))
