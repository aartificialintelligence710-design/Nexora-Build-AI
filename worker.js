import {review} from './review.js'
let raw=''
process.stdin.setEncoding('utf8')
for await(const part of process.stdin){raw+=part;if(raw.length>180000)throw Error()}
const {files,kind,auto}=JSON.parse(raw)
process.stdout.write(JSON.stringify(review(files,kind,auto)))
