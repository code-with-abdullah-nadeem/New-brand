// The sitemap needs a full address, so it is only announced when there is one.
export const GET = ({ site }) => {
  const map = site.hostname === 'localhost' ? '' : `\nSitemap: ${new URL('/sitemap.xml', site).href}\n`;
  return new Response(`User-agent: *\nAllow: /\n${map}`, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
};
