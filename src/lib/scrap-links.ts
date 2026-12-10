// A selected list can include headers, company pages, and navigation. Only keep known
// posting-detail links from rich text; plain URL input still accepts any public employer site.
export function postingDetailLinks(hrefs: string[]): string[] {
  const urls = new Set<string>()
  for (const href of hrefs) {
    let u: URL
    try { u = new URL(href) } catch { continue }
    if (!['https:', 'http:'].includes(u.protocol) || u.username || u.password || u.href.length > 2048) continue
    const host = u.hostname.toLowerCase()
    const on = (root: string) => host === root || host.endsWith(`.${root}`)
    const path = u.pathname
    if ((on('saramin.co.kr') && /\/(?:jobs\/relay|recruit)\/view\/?$/i.test(path) && u.searchParams.has('rec_idx')) ||
        (on('jobkorea.co.kr') && /^\/Recruit\/(?:GIRead|Read)\/\d+\/?$/i.test(path)) ||
        (on('wanted.co.kr') && /^\/wd\/\d+\/?$/.test(path)) ||
        (on('jumpit.co.kr') && /^\/position\/\d+\/?$/.test(path)) ||
        (on('rallit.com') && /^\/positions\/\d+(?:\/|$)/.test(path))) urls.add(u.href)
  }
  return [...urls]
}
