import { AppQueryProvider } from '@/app/query-provider/AppQueryProvider'
import { AuthProvider } from '@/infra/auth-provider/AuthProvider'
import { AppRouter } from '@/infra/route-manager/AppRouter'
import './App.css'

export default function App() {
  return (
    <AppQueryProvider>
      <div className="min-h-screen">
        <AuthProvider>
          <AppRouter />
        </AuthProvider>
      </div>
    </AppQueryProvider>
  )
}

