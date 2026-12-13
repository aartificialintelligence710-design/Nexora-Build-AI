import {crc32,inflateRawSync} from 'node:zlib'
import {safePath,uniquePaths} from './paths.js'
// In-memory only. Accept a deliberately narrow subset of single-volume ZIP.
export function unpack(buffer,limit=120000){
 const reject=()=>{throw Error('Unsupported archive')}
 const u16=i=>buffer.readUInt16LE(i),u32=i=>buffer.readUInt32LE(i)
 const end=buffer.length-22
 if(end<0||buffer.length>Math.min(limit,170000)||u32(end)!==0x06054b50||u32(end+4)||u16(end+20))reject()
 const count=u16(end+10),start=u32(end+16)
 if(!count||count>60||u16(end+8)!==count||start+u32(end+12)!==end)reject()
 let pos=start,total=0,offset=0
 const entries=[],seen=new Set(),decode=b=>new TextDecoder('utf-8',{fatal:true}).decode(b)
 for(let i=0;i<count;i++){
 if(u32(pos)!==0x02014b50||u32(pos+42)!==offset||u16(pos+34)!==0||u32(offset)!==0x04034b50)reject()
 const flags=u16(pos+8),method=u16(pos+10),checksum=u32(pos+16),size=u32(pos+20),full=u32(pos+24),n=u16(pos+28)
 if((flags&~2048)||![0,8].includes(method)||n>161||!n||full>150000-total||full>Math.max(4096,size*100))reject()
 if(!buffer.subarray(pos+8,pos+30).equals(buffer.subarray(offset+6,offset+28)))reject()
 const bytes=buffer.subarray(pos+46,pos+46+n)
 const name=decode(bytes)
 const dir=name.endsWith('/'),path=dir?name.slice(0,-1):name
 if(!safePath(path)||!Buffer.from(name).equals(bytes)||seen.has(path.toLowerCase())||!buffer.subarray(offset+30,offset+30+n).equals(bytes))reject()
 seen.add(path.toLowerCase())
 const mode=(u32(pos+38)>>>16)&0xf000
 if((mode&&mode!==(dir?0x4000:0x8000))||(dir&&full))reject()
 const from=offset+30+n+u16(offset+28)
 offset=from+size
 if(offset>start)reject()
 const data=buffer.subarray(from,offset)
 const out=method===8?inflateRawSync(data,{maxOutputLength:Math.max(1,full)}):data
 if(out.length!==full||crc32(out)!==checksum)reject()
 if(!dir)entries.push([name,decode(out)])
 total+=full
 pos+=46+n+u16(pos+30)+u16(pos+32)
 }
 if(pos!==end||offset!==start||!entries.length||entries.length>25||!uniquePaths(entries.map(([name])=>name)))reject()
 return Object.fromEntries(entries)
}
