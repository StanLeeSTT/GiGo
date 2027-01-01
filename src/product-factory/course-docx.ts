import type { CreatorLibraryVideo, GuidedCourse } from "./video-course.ts";
import { buildGuidedCourseMarkdown } from "./video-course.ts";

const encoder = new TextEncoder();
const esc = (value: string) => value.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
const u16 = (n:number) => { const b=new Uint8Array(2); new DataView(b.buffer).setUint16(0,n,true); return b; };
const u32 = (n:number) => { const b=new Uint8Array(4); new DataView(b.buffer).setUint32(0,n>>>0,true); return b; };
const join = (parts:Uint8Array[]) => { const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0)); let at=0; for(const p of parts){out.set(p,at);at+=p.length;} return out; };
function crc32(bytes:Uint8Array):number { let crc=0xffffffff; for(const byte of bytes){crc^=byte;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);} return (crc^0xffffffff)>>>0; }

function toDocumentXml(markdown:string):string {
 const body=markdown.split("\n").map((line,index)=>{
  if(!line.trim())return "<w:p/>";
  let style="";
  if(index===0&&line.startsWith("# "))style="Title";
  else if(line.startsWith("## "))style="Heading1";
  else if(line.startsWith("### ")||line.startsWith("#### "))style="Heading2";
  let value=line.replace(/^#{1,4} /,"").replace(/^[-*] /,"•  ").replace(/\*\*/g,"").replace(/\*/g,"");
  const ppr=style?"<w:pPr><w:pStyle w:val=\""+style+"\"/></w:pPr>":"";
  return "<w:p>"+ppr+"<w:r><w:t xml:space=\"preserve\">"+esc(value)+"</w:t></w:r></w:p>";
 }).join("");
 return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+body+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>';
}
function zipStored(files:Array<{name:string;content:string}>):Uint8Array {
 const local:Uint8Array[]=[];const central:Uint8Array[]=[];let offset=0;
 for(const file of files){
  const name=encoder.encode(file.name),data=encoder.encode(file.content),crc=crc32(data);
  const header=join([u32(0x04034b50),u16(20),u16(0x0800),u16(0),u16(0),u16(0),u32(crc),u32(data.length),u32(data.length),u16(name.length),u16(0),name]);
  local.push(header,data);
  central.push(join([u32(0x02014b50),u16(20),u16(20),u16(0x0800),u16(0),u16(0),u16(0),u32(crc),u32(data.length),u32(data.length),u16(name.length),u16(0),u16(0),u16(0),u16(0),u32(0),u32(offset),name]));
  offset+=header.length+data.length;
 }
 const locals=join(local),centrals=join(central);
 return join([locals,centrals,u32(0x06054b50),u16(0),u16(0),u16(files.length),u16(files.length),u32(centrals.length),u32(locals.length),u16(0)]);
}

/** Create an editable OpenXML Word document without a paid service or runtime dependency. */
export function buildGuidedCourseDocx(course:GuidedCourse,videos:CreatorLibraryVideo[]):Uint8Array {
 const markdown=buildGuidedCourseMarkdown(course,videos);
 const styles='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:rPr><w:sz w:val="22"/><w:color w:val="243447"/></w:rPr><w:pPr><w:spacing w:after="140" w:line="280"/></w:pPr></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:rPr><w:b/><w:sz w:val="36"/><w:color w:val="0B6380"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:rPr><w:b/><w:sz w:val="30"/><w:color w:val="0B6380"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:rPr><w:b/><w:sz w:val="25"/><w:color w:val="176B85"/></w:rPr></w:style></w:styles>';
 const files=[
  {name:"[Content_Types].xml",content:'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>'},
  {name:"_rels/.rels",content:'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'},
  {name:"word/document.xml",content:toDocumentXml(markdown)},
  {name:"word/styles.xml",content:styles}
 ];
 return zipStored(files);
}
