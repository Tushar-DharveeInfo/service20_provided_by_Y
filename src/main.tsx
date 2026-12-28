import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import './index.css'
import { App } from './App'
import { getExternalLaunchParams } from './serviceportal/shared/allcommon/NzAppBootstrap'

const launchParams = getExternalLaunchParams()
console.log('Y-launchParams', JSON.stringify(launchParams))

// bid/cid on the URL are what actually drive the tenant/contact identity override
// (see createAuthSession); tenantid is optional, so don't gate the title on it.
const hasExternalLaunchParams = Boolean(launchParams.bid && launchParams.cid && launchParams.tenantid)
document.title = hasExternalLaunchParams ? 'SM-Service' : 'Service'     // Set document title to sm-service if launched from sm20

const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('Root element #root not found in document')
}

createRoot(rootElement).render(
  <StrictMode>
    <App launchParams={launchParams} />
  </StrictMode>
)
