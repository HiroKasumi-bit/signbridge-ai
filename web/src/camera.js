// Camera dùng chung cho các trang nhận diện trực tiếp (Trò chuyện, Ký hiệu riêng).

const watched = new WeakSet()

/** Mở camera vào thẻ <video>. facing: 'user' (camera trước) hoặc 'environment' (camera sau).
 *  demo: đường dẫn video dùng thay camera (để kiểm thử). */
export async function openCamera(video, cam, demo = null, facing = 'user') {
  if (demo) {
    video.src = demo; video.loop = true
  } else {
    video.srcObject?.getTracks().forEach(t => t.stop()) // điện thoại thường không mở được hai camera cùng lúc
    video.srcObject = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false })
    cam.classList.toggle('mirror', facing === 'user') // camera trước: như nhìn gương; AI vẫn nhận ảnh gốc
  }
  // Trình duyệt có thể tạm dừng video khi tab ở chế độ nền: không coi là lỗi, sẽ tự phát lại
  try { await video.play() } catch (err) { if (err.name !== 'AbortError') throw err }
  if (!watched.has(video)) {
    watched.add(video)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && video.paused) video.play().catch(() => {})
    })
  }
}

/** Nút đổi camera trước/sau. Chỉ hiện khi máy có từ 2 camera (gọi sau khi đã được phép dùng camera). */
export async function flipButton(btn, video, cam) {
  const cams = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput')
  btn.hidden = cams.length < 2
  let facing = 'user'
  btn.onclick = async () => {
    btn.disabled = true
    const next = facing === 'user' ? 'environment' : 'user'
    try {
      await openCamera(video, cam, null, next)
      facing = next
    } catch (err) { // không mở được camera kia: quay lại camera cũ
      console.error('[SignBridge AI] không đổi được camera:', err)
      await openCamera(video, cam, null, facing).catch(() => {})
    } finally {
      btn.disabled = false
    }
  }
}

/** Lỗi khi mở camera -> khoá câu báo lỗi trong i18n. */
export const camError = err => err?.name === 'NotAllowedError' ? 'cam.denied' : err?.name === 'NotFoundError' ? 'cam.none' : 'cam.fail'

/** Gọi fn mỗi khi video có khung hình mới. Đổi camera có thể làm trình duyệt huỷ vòng lặp: tự chạy lại khi video phát. */
export function everyFrame(video, fn) {
  let gen = 0, last = 0
  const start = () => {
    const mine = ++gen // chỉ một vòng lặp chạy tại một lúc
    const tick = () => {
      if (mine !== gen) return
      last = performance.now()
      fn()
      video.requestVideoFrameCallback ? video.requestVideoFrameCallback(tick) : requestAnimationFrame(tick)
    }
    tick()
  }
  video.addEventListener('playing', () => { if (performance.now() - last > 300) start() })
  start()
}

/** Chấm các điểm khớp tay lên hình (chấm nhỏ, màu thương hiệu). */
export function drawHands(overlay, video, hands) {
  const ctx = overlay.getContext('2d')
  if (overlay.width !== video.videoWidth) { overlay.width = video.videoWidth; overlay.height = video.videoHeight }
  ctx.clearRect(0, 0, overlay.width, overlay.height)
  hands.forEach((h, i) => {
    ctx.fillStyle = i ? '#FFC431' : '#1FB3A6'
    for (const p of h) { ctx.beginPath(); ctx.arc(p.x * overlay.width, p.y * overlay.height, 3.5, 0, 7); ctx.fill() }
  })
}
