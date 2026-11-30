"use client";

import { useEffect, useMemo, useRef, useState } from 'react';
import { Html } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { createArchiveCrtSurface } from './ArchiveCrtSurface';
import { archiveTerminalPose } from './ArchiveInteractionMotion';
import { inputManager } from '@/lib/input/InputManager';
import { useExpeditionStore } from '@/lib/expedition/store';
import { OUTCOME_LABELS, type ExpeditionRecord } from '@/lib/expedition/types';

const MENU = ['LOCAL RECORD INDEX', 'CORRESPONDENCE', 'EXPEDITION REGISTER', 'SYSTEM STATUS'];

export function drawArchiveTerminal(canvas: HTMLCanvasElement, page: number, selected: number, records: ExpeditionRecord[] = [], registerIndex = 0) {
  const ctx = canvas.getContext('2d');if (!ctx) return;
  ctx.fillStyle='#000';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle='#90bd98';ctx.font='26px monospace';ctx.fillText('INSTITUTIONAL REPOSITORY',180,100);
  ctx.font='17px monospace';ctx.fillStyle='#628b68';ctx.fillText('LOCAL TERMINAL 7-B   /   OFFLINE INDEX',180,140);
  ctx.fillRect(160,170,704,2);
  ctx.fillStyle='#7ca584';ctx.font='20px monospace';
  if (page===0) {
    ctx.fillText('SELECT A DIRECTORY',160,240);
    MENU.forEach((label,index)=>{
      const y=292+index*82;
      if(index===selected){ctx.fillStyle='#14241a';ctx.fillRect(140,y,744,68);}
      ctx.fillStyle=index===selected?'#b9d6b6':'#739d7d';
      ctx.fillText(`${index===selected?'>':' '}  0${index+1}   ${label}`,160,y+42);
    });
  } else if (page===3) {
    // Permanent Expedition Register, read directly from the expedition store.
    ctx.fillText('EXPEDITION REGISTER',160,236);
    ctx.font='15px monospace';ctx.fillStyle='#5f8765';
    ctx.fillText('NO.  CASE                          DATE        DURATION   OUTCOME',160,272);
    ctx.fillRect(160,284,704,1);
    if (records.length===0) {
      ctx.font='19px monospace';ctx.fillStyle='#739d7d';
      ctx.fillText('NO EXPEDITIONS RECORDED',160,330);
      ctx.font='15px monospace';ctx.fillStyle='#5f8765';
      ctx.fillText('Field records appear here after the investigator returns.',160,372);
    } else {
      const rows=records.slice(-10).reverse();
      rows.forEach((record,index)=>{
        const y=312+index*44;
        if(index===registerIndex){ctx.fillStyle='#14241a';ctx.fillRect(140,y-26,744,38);}
        ctx.fillStyle=index===registerIndex?'#b9d6b6':'#739d7d';
        ctx.font='16px monospace';
        const date=new Date(record.startedAt);
        const stamp=`${date.getUTCFullYear()}-${String(date.getUTCMonth()+1).padStart(2,'0')}-${String(date.getUTCDate()).padStart(2,'0')}`;
        const mins=Math.max(1,Math.round(record.durationMs/60000));
        const name=record.caseName.slice(0,26).padEnd(26,' ');
        const outcome=OUTCOME_LABELS[record.outcome].slice(0,22);
        ctx.fillText(`${String(record.number).padStart(3,'0')}  ${name}  ${stamp}  ${String(mins).padStart(4,'0')} min  ${outcome}`,160,y);
      });
    }
  } else {
    ctx.fillText(MENU[page-1],160,240);
    const lines=page===1?['RECORD INDEX NOT CONNECTED','No local records have been synchronized.','Awaiting catalogue integration.']:
      page===2?['CORRESPONDENCE QUEUE EMPTY','No messages have been received.','Local communications are offline.']:
      ['DISPLAY ............... READY','LOCAL STORAGE ......... STANDBY','NETWORK ............... DISCONNECTED'];
    lines.forEach((line,i)=>ctx.fillText(line,160,320+i*58));
    ctx.fillStyle='#628b68';ctx.font='15px monospace';ctx.fillText('PLACEHOLDER DATA / SERVICES NOT CONNECTED',160,550);
  }
  ctx.fillStyle='#486f50';ctx.font='16px monospace';
  ctx.fillText(page===0?'ARROWS / SELECT     ENTER / OPEN':page===3?'ARROWS / SELECT ROW     ENTER / OPEN RECORD':'BACKSPACE / RETURN TO DIRECTORY',180,642);
  ctx.fillText('ESC / STEP BACK                         7-B',180,690);
}

export default function ArchiveCrtTerminal({object}: {object: THREE.Object3D}) {
  const camera=useThree(state=>state.camera) as THREE.PerspectiveCamera;
  const surface = useMemo(()=>createArchiveCrtSurface(object),[object]);
  const screen = useRef<THREE.Mesh>(null), spill = useRef<THREE.SpotLight>(null);
  const spillTarget=useMemo(()=>{const target=new THREE.Object3D();target.position.copy(surface.center);target.position.z+=1;return target;},[surface]);
  const [active,setActive]=useState(false);
  const activeRef=useRef(false),powered=useRef(false),opened=useRef(0);
  const page=useRef(0),selected=useRef(0),controls=useRef<HTMLDivElement>(null);
  const registerIndex=useRef(0);
  const htmlPortal=useMemo(()=>({current:document.body}),[]);
  const canvas=useMemo(()=>{const c=document.createElement('canvas');c.width=1024;c.height=768;drawArchiveTerminal(c,0,0);return c;},[]);
  const texture=useMemo(()=>{
    const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;
    t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;return t;
  },[canvas]);
  const material=useMemo(()=>new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,blending:THREE.AdditiveBlending,
    uniforms:{uDisplay:{value:texture},uPower:{value:0}},
    vertexShader:`varying vec2 vCrtUv;void main(){vCrtUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`uniform sampler2D uDisplay;uniform float uPower;varying vec2 vCrtUv;
      void main(){
        if(uPower<.002)discard;
        vec2 p=vCrtUv-.5;
        float raster=smoothstep(0.0,.75,uPower);
        float halfHeight=max(.001,raster*.5);
        float beam=1.0-smoothstep(halfHeight,halfHeight+max(fwidth(p.y),.003),abs(p.y));
        vec2 displayUv=vec2(vCrtUv.x,p.y/max(raster,.002)+.5);
        vec3 phosphor=texture2D(uDisplay,clamp(displayUv,.001,.999)).rgb;
        float scanFilter=1.0-smoothstep(.25,.8,fwidth(vCrtUv.y)*720.0);
        float scan=1.0-.06*scanFilter*(.5+.5*cos(vCrtUv.y*4523.893));
        float falloff=1.0-.25*dot(p*1.4,p*1.4);
        vec3 startup=vec3(.18,.28,.19)*(1.0-raster)*exp(-p.x*p.x*16.0);
        gl_FragColor=vec4((phosphor*1.65*scan*falloff+startup)*beam*smoothstep(0.0,.12,uPower),1.0);
        #include <colorspace_fragment>
      }`,
  }),[texture]);
  const recordsFor=()=>useExpeditionStore.getState().records;
  const redraw=()=>{drawArchiveTerminal(canvas,page.current,selected.current,recordsFor(),registerIndex.current);texture.needsUpdate=true;};
  useEffect(()=>{
    const open=()=>{
      if(activeRef.current || !(window as unknown as {__archiveReady?:boolean}).__archiveReady || !screen.current)return;
      const mesh=screen.current;mesh.updateWorldMatrix(true,false);
      const center=surface.center.clone().applyMatrix4(mesh.matrixWorld);
      const normal=new THREE.Vector3(0,0,1).transformDirection(mesh.matrixWorld);
      const scale=mesh.getWorldScale(new THREE.Vector3());
      const focus={center:center.toArray(),normal:normal.toArray(),width:surface.width*Math.abs(scale.x),height:surface.height*Math.abs(scale.y)};
      const distance=archiveTerminalPose(camera,focus).position.distanceTo(center);
      activeRef.current=true;powered.current=true;opened.current=performance.now();setActive(true);
      page.current=0;selected.current=0;registerIndex.current=0;drawArchiveTerminal(canvas,0,0,recordsFor(),0);texture.needsUpdate=true;
      inputManager.setContext("TERMINAL");
      document.exitPointerLock?.();
      window.dispatchEvent(new CustomEvent('archive:inspection-start',{detail:{distance}}));
      window.dispatchEvent(new CustomEvent('archive:terminal-focus',{detail:focus}));
    };
    const exit=()=>{powered.current=false;};
    const closed=()=>{
      activeRef.current=false;powered.current=false;setActive(false);
      if (inputManager.getContext() === "TERMINAL") inputManager.setContext("AWAITING_POINTER_LOCK");
    };
    const key=(event:KeyboardEvent)=>{
      if(!activeRef.current || event.repeat)return;
      if(event.key==='Enter'&&(event.target as HTMLElement|null)?.closest?.('button'))return;
      if(!['Escape','ArrowUp','ArrowDown','Enter','Backspace','Tab'].includes(event.key))return;
      if(event.key==='Tab'){event.preventDefault();controls.current?.querySelector('button')?.focus();return;}
      event.preventDefault();event.stopImmediatePropagation();
      if(event.key==='Escape'){window.dispatchEvent(new CustomEvent('archive:terminal-exit'));return;}
      if(!powered.current || performance.now()-opened.current<1350)return;
      if(event.key==='Backspace')page.current=0;
      else if(page.current===0){
        if(event.key==='ArrowDown')selected.current=(selected.current+1)%MENU.length;
        if(event.key==='ArrowUp')selected.current=(selected.current+MENU.length-1)%MENU.length;
        if(event.key==='Enter'){page.current=selected.current+1;registerIndex.current=0;}
      } else if(page.current===3){
        const rows=Math.min(10,recordsFor().length);
        if(rows>0 && event.key==='ArrowDown')registerIndex.current=(registerIndex.current+1)%rows;
        if(rows>0 && event.key==='ArrowUp')registerIndex.current=(registerIndex.current+rows-1)%rows;
        if(event.key==='Enter' && rows>0){
          const list=recordsFor().slice(-10).reverse();
          const record=list[registerIndex.current];
          if(record)window.dispatchEvent(new CustomEvent('vp:open-expedition-record',{detail:record}));
        }
      }
      drawArchiveTerminal(canvas,page.current,selected.current,recordsFor(),registerIndex.current);texture.needsUpdate=true;
    };
    window.addEventListener('archive:terminal-open',open);
    window.addEventListener('archive:terminal-exit',exit);
    window.addEventListener('archive:terminal-closed',closed);
    window.addEventListener('keydown',key,true);
    return ()=>{
      window.removeEventListener('archive:terminal-open',open);window.removeEventListener('archive:terminal-exit',exit);
      window.removeEventListener('archive:terminal-closed',closed);window.removeEventListener('keydown',key,true);
      if(activeRef.current)window.dispatchEvent(new CustomEvent('archive:inspection-end'));
    };
  },[surface,canvas,texture,camera]);
  useEffect(()=>{
    if(!active)return;const id=requestAnimationFrame(()=>controls.current?.focus());
    return ()=>cancelAnimationFrame(id);
  },[active]);
  const textureAlive=useRef(false);
  useEffect(()=>{textureAlive.current=true;return()=>{textureAlive.current=false;window.setTimeout(()=>{if(!textureAlive.current)texture.dispose();},0);};},[texture]);
  useFrame((_,delta)=>{
    material.uniforms.uPower.value=THREE.MathUtils.damp(material.uniforms.uPower.value,powered.current?1:0,6,Math.max(0,delta));
    if(spill.current)spill.current.intensity=.045*material.uniforms.uPower.value;
  });
  return <>
    <mesh ref={screen} name="archive-crt-phosphor" geometry={surface.geometry} material={material}
      onClick={event=>{
        if(!activeRef.current || !powered.current || performance.now()-opened.current<1350 || !event.uv)return;
        event.stopPropagation();const y=(1-event.uv.y)*768;
        if(page.current===3 && y>=312 && y<312+Math.min(10,recordsFor().length)*44){
          const index=Math.max(0,Math.floor((y-312)/44));
          const list=recordsFor().slice(-10).reverse();
          const record=list[index];
          if(record)window.dispatchEvent(new CustomEvent('vp:open-expedition-record',{detail:record}));
        }
        else if(page.current!==0)page.current=0;
        else if(y>=292&&y<538){selected.current=Math.min(MENU.length-1,Math.floor((y-292)/82));page.current=selected.current+1;registerIndex.current=0;}
        redraw();
      }} />
    <primitive object={spillTarget} />
    <spotLight ref={spill} name="archive-crt-screen-spill" position={[surface.center.x,surface.center.y,surface.geometry.boundingBox!.max.z+.002]}
      target={spillTarget} angle={Math.PI/2.05} penumbra={.6} color="#9cbb92" intensity={0} distance={.7} decay={2} />
    {active&&<Html fullscreen portal={htmlPortal} calculatePosition={(_,__,size)=>[size.width/2,size.height/2]} style={{pointerEvents:'none'}} zIndexRange={[155,150]}>
      <div ref={element=>{controls.current=element;if(element&&activeRef.current)element.focus();}} data-archive-terminal-controls className="archiveInspectionRoot" role="dialog" aria-modal="true" aria-label="Archive computer terminal. Arrow keys select a directory, Enter opens it, Backspace returns, Escape steps back." tabIndex={-1}
        style={{position:'absolute',inset:0,pointerEvents:'none',outline:'none'}}>
        <button type="button" onClick={()=>window.dispatchEvent(new CustomEvent('archive:terminal-exit'))}
          style={{position:'absolute',bottom:28,right:32,pointerEvents:'auto',background:'rgba(5,9,7,.85)',border:'1px solid #8c9d8055',color:'#b9c6ae',font:'11px monospace',padding:'12px 18px',cursor:'pointer'}}>
          ESC · STEP BACK
        </button>
      </div>
    </Html>}
  </>;
}
