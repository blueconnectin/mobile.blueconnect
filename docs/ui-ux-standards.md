# BCI UI/UX standard — 12 principles

This is the common design and release checklist for active BCI applications. Each application retains its own existing brand palette, icon, terminology, user roles, records, business rules and login mode. Do not import the Invoice teal into other apps. Avoid new features solely for appearance.

## Visual system

1. **Visual hierarchy.** Prioritize actionable status, essential figures and the primary next step. Keep one clearly dominant action per task. Avoid stacked headings and redundant labels.
2. **Spacing.** Use a 4 px base grid (4, 8, 12, 16, 20, 24, 32 px). Use compact spacing in tables and appropriate separation between sections. Avoid decorative empty space and oversize cards.
3. **Type scale.** Caption 12 px, label 14 px, body 16 px, section heading 20 px, page heading 24 px; prominent figures up to 32 px. Adapt to narrow screens. Do not truncate currency or quantities.
4. **Semantic color.** Keep application branding in primary actions. Use green for successful/verified, blue for information or pending review, amber for attention, red for blocked/error/overdue, and gray for inactive or draft. Always add meaningful text, not color alone. Use accessible contrast.
5. **Thumb zone.** Aim for touch areas at least 44×44 px. Primary mobile actions are at the bottom of their task and frequently used navigation is within reach. Preserve safe areas and avoid covered content.
6. **Micro-interactions.** Visible pressed, focus, loading, success and failure states. Keep animations short (about 140 ms), avoid artificial delay, and respect reduced-motion settings.

## Workflow and usability

7. **Progressive disclosure.** Keep the essential information visible. Let users expand optional actions, filters, details and history. Never hide critical alerts, permissions, or validation errors.
8. **Consistency.** Reuse navigation, action labels, filters, forms, status names and table conventions. Respect the existing brand and task-specific workflow.
9. **Accessibility.** Use meaningful labels, keyboard focus, semantic HTML, visible error text and readable contrast. Use responsive layouts without page-wide overflow; wide tables can have their own scroll regions.
10. **Error prevention.** Preserve existing backend validation and permissions. Explain invalid input and keep recoverable edits. Prevent duplicate in-progress actions, make destructive actions explicit, and don't confuse zero with missing data.
11. **Efficient workflow.** Put the next action where users expect it; avoid redundant clicks or unrelated metadata. Keep filters compact and preserve context where possible.
12. **Loading, empty and error states.** Differentiate waiting, genuinely empty, partial/unavailable, unauthorized and failure states. Provide a safe retry, reset, or relevant next action. Never show fabricated zeroes or silently treat a failed data read as no records.

## Release acceptance

- Compare current source to the approved version and identify concrete gaps; do not rewrite just to conform.
- Check relevant roles and 320–390 px mobile, tablet, desktop. Test real entry points with synthetic fixtures including empty/error/slow/permission states and keyboard/touch.
- Keep roles, authentication, SSO, data, financial/stock calculations, customer status and public workflows unchanged unless separately approved. Follow-up remains without login; the retired FTTH system is excluded.
- Preview before new visual releases. Verify exact changed code, CI, deployed version and protected anonymous endpoints. Record remaining limits honestly.

## Premium BCI visual direction (approved for implementation 30 Dec 2026)

- Preserve the existing logo and each application's distinct brand color. Pair a dark tonal brand section with a neutral light workspace; reserve emphasis for the main status, amount or task.
- Use a stronger, responsive headline and numerical typography with readable body text, real metrics and accurate proportional graphics. Add no decorative or fabricated chart data.
- Prefer grouped rows, restrained separators and layered, minimally outlined surfaces over repetitive boxed metadata. Details, status quality, scope and source-specific actions remain available through labeled disclosures.
- On mobile prioritize compact task content and controls; desktop may use an accessible sidebar and a purposeful multi-column layout. Details default closed where appropriate, with readable full values on expansion.
- Missing data displays a dash, not zero; retain role gates, access checks, loading and safe retry behavior. Do not fetch new private data for cosmetic changes.
- Preview local implementation with synthetic data and obtain separate approval before publication.

## Penyempurnaan tata letak setelah rilis premium

- Pada tablet, dua layanan panjang berbagi satu baris jika tersedia ruang; prioritas manajemen dua kolom tanpa mengubah nilai.
- Pada HP, kartu ringkasan sumber menempatkan identitas dan status di kiri, angka utama di kanan. Peringatan/laporan yang belum tersedia tetap terlihat.
- Daftar akses akun menggunakan satu permukaan dengan pembatas baris, tombol kembali jelas, dan peringatan sesi ringkas.
- Manajemen pengguna mempertahankan seluruh formulir, status, izin, verifikasi, dan konfirmasi. Label panjang harus membungkus dalam batas kartu.
- Uji kondisi sintetis pada lebar 360/390/768/1024/1440 serta 320 bila relevan; tidak ada scroll halaman horizontal, data terpotong, atau perubahan akses.
