const {app,BrowserWindow,session}=require('electron');
const path=require('node:path');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.whenReady().then(()=>{
 session.defaultSession.setPermissionRequestHandler((_web,_permission,callback)=>callback(false));
 const win=new BrowserWindow({
   width:1440,height:960,minWidth:960,minHeight:680,
   backgroundColor:'#071018',autoHideMenuBar:true,fullscreenable:true,
   title:'Voxel Anaconda',
   webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true}
 });
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 win.webContents.on('will-navigate',e=>e.preventDefault());
 win.webContents.on('before-input-event',(event,input)=>{
   if(input.type==='keyDown'&&(input.key==='F11'||(input.alt&&input.key==='Enter'))){
     event.preventDefault();
     win.setFullScreen(!win.isFullScreen());
   }
 });
 win.loadFile(path.join(__dirname,'JUGAR.html'));
});
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit()});
