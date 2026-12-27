import { AppProviders } from './context/AppContext'
import FoodApp from './components/app/FoodApp'

function App() {
  return (
    <AppProviders>
      <FoodApp />
    </AppProviders>
  )
}

export default App
