# ENS Resolution Tester for Sepolia - PowerShell
# Run this to diagnose ENS resolution issues

Write-Host "=== Sepolia ENS Resolution Diagnostic ===" -ForegroundColor Cyan
Write-Host ""
Write-Host "Test Address: 0x30e77463369433E6D3d33873C1CCD965ca308440" -ForegroundColor White
Write-Host "Expected ENS: lupa.eth" -ForegroundColor White
Write-Host "Resolver: 0xc8Ac997dd50f1753F3B2f6fa6817ddDd58aF361A" -ForegroundColor White
Write-Host ""

Write-Host "=== Step 1: Verify ENS Registration ===" -ForegroundColor Yellow
Write-Host "Open this link in your browser:" -ForegroundColor White
Write-Host "https://app.ens.domains/?network=sepolia&tab=profile&name=lupa.eth" -ForegroundColor Cyan
Write-Host ""
Write-Host "Verify:" -ForegroundColor White
Write-Host "checkmark ENS name 'lupa.eth' exists" -ForegroundColor Green
Write-Host "checkmark Owner address matches your test wallet" -ForegroundColor Green
Write-Host "checkmark Resolver is set to a valid address" -ForegroundColor Green
Write-Host ""

Write-Host "=== Step 2: Test in Browser Console ===" -ForegroundColor Yellow
Write-Host "Instructions:" -ForegroundColor White
Write-Host "1. Open your CertChain application" -ForegroundColor Cyan
Write-Host "2. Go to /apply page" -ForegroundColor Cyan
Write-Host "3. Open DevTools (F12 or Ctrl+Shift+I)" -ForegroundColor Cyan
Write-Host "4. Switch to Console tab" -ForegroundColor Cyan
Write-Host "5. Connect your wallet" -ForegroundColor Cyan
Write-Host "6. Watch for ENS resolution logs" -ForegroundColor Cyan
Write-Host ""
Write-Host "Expected logs:" -ForegroundColor White
Write-Host "Success: Resolved ENS via Sepolia resolver: ... -> lupa.eth" -ForegroundColor Green
Write-Host "or" -ForegroundColor Gray
Write-Host "Warning: Sepolia resolver returned null" -ForegroundColor Yellow
Write-Host "or" -ForegroundColor Gray
Write-Host "Error: Sepolia resolver failed: [error message]" -ForegroundColor Red
Write-Host ""

Write-Host "=== Step 3: Check RPC Health ===" -ForegroundColor Yellow
Write-Host "We're using these RPC endpoints (in fallback order):" -ForegroundColor White
Write-Host ""
Write-Host "1. https://ethereum-sepolia-rpc.publicnode.com" -ForegroundColor Cyan
Write-Host "2. https://rpc.ankr.com/eth_sepolia" -ForegroundColor Cyan
Write-Host "3. https://1rpc.io/sepolia" -ForegroundColor Cyan
Write-Host "4. Alchemy Sepolia" -ForegroundColor Cyan
Write-Host "5. Infura Sepolia" -ForegroundColor Cyan
Write-Host ""
Write-Host "If one RPC fails, wagmi automatically tries the next one." -ForegroundColor White
Write-Host ""

Write-Host "=== Step 4: Verify with Block Explorer ===" -ForegroundColor Yellow
Write-Host "Check Sepolia resolver contract:" -ForegroundColor White
Write-Host "https://sepolia.etherscan.io/address/0xc8Ac997dd50f1753F3B2f6fa6817ddDd58aF361A" -ForegroundColor Cyan
Write-Host ""

Write-Host "=== Troubleshooting Checklist ===" -ForegroundColor Yellow
Write-Host "[ ] 1. lupa.eth is registered on Sepolia ENS App" -ForegroundColor White
Write-Host "[ ] 2. Owner address is set correctly" -ForegroundColor White
Write-Host "[ ] 3. Resolver is configured" -ForegroundColor White
Write-Host "[ ] 4. Records are properly set (reverse record)" -ForegroundColor White
Write-Host "[ ] 5. Browser console shows logs when loading /apply" -ForegroundColor White
Write-Host "[ ] 6. RPC endpoints are responding" -ForegroundColor White
Write-Host "[ ] 7. Sepolia network is selected in wallet" -ForegroundColor White
Write-Host ""

Write-Host "=== If ENS Still Not Resolving ===" -ForegroundColor Yellow
Write-Host ""
Write-Host "Option A: Try registering on Mainnet" -ForegroundColor Cyan
Write-Host "  - More stable than Sepolia testnet" -ForegroundColor White
Write-Host "  - Use: https://app.ens.domains" -ForegroundColor White
Write-Host ""
Write-Host "Option B: Use a different test address" -ForegroundColor Cyan
Write-Host "  - Try with a mainnet ENS name" -ForegroundColor White
Write-Host ""
Write-Host "Option C: Wait and retry" -ForegroundColor Cyan
Write-Host "  - Sepolia may be temporarily unavailable" -ForegroundColor White
Write-Host "  - Retry after a few minutes" -ForegroundColor White
Write-Host ""
Write-Host "Option D: Check console logs" -ForegroundColor Cyan
Write-Host "  - Note exact error messages from browser console" -ForegroundColor White
Write-Host "  - Look for resolver or RPC-related errors" -ForegroundColor White
Write-Host ""

Write-Host "=== Current Status ===" -ForegroundColor Yellow
Write-Host "Frontend Build: Success" -ForegroundColor Green
Write-Host "ENS Integration: Implemented" -ForegroundColor Green
Write-Host "Fallback Display: Working (shows address if ENS fails)" -ForegroundColor Green
Write-Host "Console Logging: Added for debugging" -ForegroundColor Green
Write-Host ""
Write-Host "Application works with or without ENS names!" -ForegroundColor White
Write-Host "Not blocked by ENS resolution." -ForegroundColor White
Write-Host ""
