import '@testing-library/jest-dom'
import { configure } from '@testing-library/react'

// Increase default waitFor timeout to accommodate dynamic-import based components
configure({ asyncUtilTimeout: 10000 })
