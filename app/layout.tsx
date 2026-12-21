import '@fontsource-variable/inter'
import '@xyflow/react/dist/style.css'
import './globals.css'
export const metadata = {
  title: 'Robotics supply chain',
  description: 'Company directory, dependencies and evidence',
  robots: { index: false, follow: false },
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
