import { createECDH } from 'node:crypto'
import { writeFileSync } from 'node:fs'
const destination=process.argv[2]
if(!destination)throw new Error('Pass an ignored, private output .env path. Never commit this file.')
const subject=process.env.VAPID_SUBJECT
if(!subject||!/^mailto:[^\s@]+@[^\s@]+$|^https:\/\//.test(subject))throw new Error('Set VAPID_SUBJECT to a contact mailto: or HTTPS address.')
const curve=createECDH('prime256v1');curve.generateKeys()
writeFileSync(destination,'VAPID_PUBLIC_KEY='+curve.getPublicKey().toString('base64url')+'\nVAPID_PRIVATE_KEY='+curve.getPrivateKey().toString('base64url')+'\nVAPID_SUBJECT='+subject+'\n',{flag:'wx',mode:0o600})
console.log('VAPID keys saved. Preserve this file securely across deployments; keys were not printed.')
