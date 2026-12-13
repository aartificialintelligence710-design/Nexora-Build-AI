import {crc32} from 'node:zlib'
export function zip(files){
 const local=[],central=[]
 let offset=0
 for(const [name,text] of Object.entries(files)){
 const data=Buffer.from(text), n=Buffer.from(name)
 const h=Buffer.alloc(30)
 h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt16LE(33,12)
 h.writeUInt32LE(crc32(data),14);h.writeUInt32LE(data.length,18);h.writeUInt32LE(data.length,22);h.writeUInt16LE(n.length,26)
 const c=Buffer.alloc(46)
 c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);h.copy(c,6,4);c.writeUInt32LE(offset,42)
 local.push(h,n,data);central.push(c,n);offset+=30+n.length+data.length
 }
 const end=Buffer.alloc(22)
 end.writeUInt32LE(0x06054b50);end.writeUInt16LE(central.length/2,8);end.writeUInt16LE(central.length/2,10)
 end.writeUInt32LE(Buffer.concat(central).length,12);end.writeUInt32LE(offset,16)
 return Buffer.concat([...local,...central,end])
}
