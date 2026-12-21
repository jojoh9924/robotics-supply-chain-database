import { sheetId } from '@/lib/sheets'
import { analyst } from '@/lib/auth'
import { tabs } from '@/lib/schema'
import { editUrl, load } from '@/lib/source'
export async function GET(req: Request) {
  if (!(await analyst()))
    return new Response('Analyst access required', { status: 403 })
  const q = new URL(req.url).searchParams,
    tab = tabs.find((t) => t === q.get('tab'))
  if (!tab || !process.env.GOOGLE_SHEET_ID)
    return new Response('Live Sheets connection required', { status: 409 })
  try {
    const url = editUrl(
      await load(),
      tab,
      q.get('id') || '',
      sheetId(),
    )
    return new Response(null, {
      status: 302,
      headers: {
        Location: url,
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
      },
    })
  } catch {
    return new Response(
      'Unable to identify a unique live record. Refresh and check data quality.',
      { status: 409 },
    )
  }
}
