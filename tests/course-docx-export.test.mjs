import test from "node:test";
import assert from "node:assert/strict";
import { buildGuidedCourseDocx } from "../src/product-factory/course-docx.ts";

test("course DOCX export is a valid ZIP-based OpenXML package with editable lesson content",()=>{
 const course={title:"Creator workflow course",subtitle:"A guided course",targetAudience:"New creators",promisedOutcome:"Build a repeatable workflow",prerequisites:["A sample project"],modules:[{title:"Plan",lessons:[{id:"lesson-1",title:"Map the process",objective:"Create a workflow map",estimatedMinutes:20,videoCues:[{videoId:"video-1",startSeconds:62,endSeconds:145,teachingPurpose:"See the planning example"}],steps:[{title:"Draft stages",instruction:"Write the workflow stages",expectedOutput:"A six-stage workflow",timeMinutes:10}],checkpoint:"A peer can follow the map",commonMistakes:["Skipping review"]}]}]};
 const videos=[{id:"video-1",title:"Creator workshop",url:"https://example.com/video",platform:"YouTube",durationSeconds:300,rightsStatus:"owner_created"}];
 const bytes=buildGuidedCourseDocx(course,videos);
 assert.ok(bytes instanceof Uint8Array);
 assert.equal(new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(0,true),0x04034b50);
 assert.equal(new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(bytes.length-22,true),0x06054b50);
 const archive=new TextDecoder().decode(bytes);
 assert.match(archive,/\[Content_Types\]\.xml/);
 assert.match(archive,/word\/document\.xml/);
 assert.match(archive,/Creator workflow course/);
 assert.match(archive,/01:02–02:25/);
 assert.match(archive,/A six-stage workflow/);
 assert.match(archive,/Checkpoint:/);
});
