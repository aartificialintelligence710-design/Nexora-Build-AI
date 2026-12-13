// Explicit enrollment helper. Never emit a seed into redirected output or CI logs.
import {setupSecret} from './operator.js'
if(!process.stdout.isTTY)throw Error('Use an interactive, private terminal')
console.log('Set up a time-based account named Nexora in your authenticator. Use SHA-1, 6 digits, 30 seconds.')
console.log('Store the same key in your local secret manager as ADMIN_TOTP_SECRET. Never share the key.')
console.log(setupSecret())
