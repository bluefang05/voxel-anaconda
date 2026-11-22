const {app,BrowserWindow,session}=require('electron');
const path=require('node:path');
app.whenReady().then(()=>{
 session.defaultSession.setPermissionRequestHandler((_web,_permission,callback)=>callback(false));
 const win=new BrowserWindow({width:1440,height:960,minWidth:960,minHeight:720,backgroundColor:'#071018',autoHideMenuBar:true,webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true}});
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 win.webContents.on('will-navigate',e=>e.preventDefault());
 win.loadFile(path.join(__dirname,'web/index.html'));
});
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit()});
