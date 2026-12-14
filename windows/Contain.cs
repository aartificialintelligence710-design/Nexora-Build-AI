// Private harness for compiler-owned fixture tests. Creates a disposable AppContainer profile.
// Build for x64 using the inbox .NET Framework compiler.
using System;
using System.IO;
using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Security.AccessControl;
using System.Security.Principal;
using System.Text;

class Contain {
    [StructLayout(LayoutKind.Sequential)]
    struct Start {
        public int size;
        public IntPtr reserved, desktop, title;
        public int x,y,w,h,cx,cy,fill,flags;
        public short show, pad;
        public IntPtr data,input,output,error,attributes;
    }
    struct Proc { public IntPtr process,thread; public uint pid,tid; }
    struct Caps { public IntPtr sid, list; public uint count, reserved; }
    [StructLayout(LayoutKind.Explicit,Size=144)]
    struct Limits {
        [FieldOffset(16)] public uint flags;
        [FieldOffset(40)] public uint processes;
        [FieldOffset(112)] public ulong memory;
    }
    struct Rate { public uint flags, rate; }
    [DllImport("userenv.dll",CharSet=CharSet.Unicode)] static extern int CreateAppContainerProfile(string name,string display,string description,IntPtr capabilities,int count,out IntPtr sid);
    [DllImport("userenv.dll",CharSet=CharSet.Unicode)] static extern int DeleteAppContainerProfile(string name);
    [DllImport("kernel32.dll",SetLastError=true)] static extern bool InitializeProcThreadAttributeList(IntPtr a,int count,int flags,ref IntPtr size);
    [DllImport("kernel32.dll",SetLastError=true)] static extern bool UpdateProcThreadAttribute(IntPtr a,uint flags,IntPtr key,ref Caps caps,IntPtr size,IntPtr prev,IntPtr ret);
    [DllImport("kernel32.dll",SetLastError=true)] static extern bool UpdateProcThreadAttribute(IntPtr a,uint flags,IntPtr key,ref IntPtr handle,IntPtr size,IntPtr prev,IntPtr ret);
    [DllImport("kernel32.dll")] static extern void DeleteProcThreadAttributeList(IntPtr a);
    [DllImport("kernel32.dll",SetLastError=true,CharSet=CharSet.Unicode)] static extern bool CreateProcessW(string image,StringBuilder cmd,IntPtr proc,IntPtr thread,bool inherit,uint flags,IntPtr env,string cwd,ref Start startup,out Proc result);
    [DllImport("kernel32.dll",SetLastError=true)] static extern IntPtr CreateJobObject(IntPtr a,IntPtr n);
    [DllImport("kernel32.dll",SetLastError=true)] static extern bool SetInformationJobObject(IntPtr job,int kind,ref Limits limits,int size);
    [DllImport("kernel32.dll",SetLastError=true)] static extern bool SetInformationJobObject(IntPtr job,int kind,ref Rate rate,int size);
    [DllImport("kernel32.dll",SetLastError=true)] static extern bool QueryInformationJobObject(IntPtr job,int kind,out Limits limits,int size,out int returned);
    [DllImport("kernel32.dll",SetLastError=true)] static extern bool QueryInformationJobObject(IntPtr job,int kind,out Rate rate,int size,out int returned);
    [DllImport("kernel32.dll",SetLastError=true)] static extern bool AssignProcessToJobObject(IntPtr job,IntPtr process);
    [DllImport("kernel32.dll",SetLastError=true)] static extern bool IsProcessInJob(IntPtr p,IntPtr job,out bool inside);
    [DllImport("kernel32.dll",SetLastError=true)] static extern uint ResumeThread(IntPtr thread);
    [DllImport("kernel32.dll")] static extern bool TerminateProcess(IntPtr process,uint code);
    [DllImport("kernel32.dll")] static extern uint WaitForSingleObject(IntPtr process,uint ms);
    [DllImport("kernel32.dll")] static extern bool GetExitCodeProcess(IntPtr process,out uint code);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
    [DllImport("advapi32.dll")] static extern IntPtr FreeSid(IntPtr sid);
    [DllImport("advapi32.dll",SetLastError=true)] static extern bool OpenProcessToken(IntPtr p,int access,out IntPtr token);
    [DllImport("advapi32.dll",SetLastError=true)] static extern bool GetTokenInformation(IntPtr token,int kind,IntPtr buf,int size,out int len);
    static void Check(bool ok,string step){
        if(!ok)throw new Exception(step+" "+Marshal.GetLastWin32Error());
    }
    static void Verify(IntPtr p,IntPtr job,SecurityIdentifier expected){
        bool inside;
        Check(IsProcessInJob(p,job,out inside)&&inside,"membership");
        Limits actual;
        Rate cpu;
        int bytes;
        Check(QueryInformationJobObject(job,9,out actual,144,out bytes)&&bytes==144,"job readback");
        Check((actual.flags&0x2108)==0x2108&&actual.processes==1&&actual.memory==268435456UL,"job limits");
        Check(QueryInformationJobObject(job,15,out cpu,8,out bytes)&&bytes==8,"cpu readback");
        Check(cpu.flags==5&&cpu.rate==2500,"cpu limit");
        IntPtr token;
        Check(OpenProcessToken(p,8,out token),"token");
        IntPtr buf=Marshal.AllocHGlobal(4096);
        try{
            int len;
            Check(GetTokenInformation(token,29,buf,4096,out len)&&Marshal.ReadInt32(buf)==1,"AppContainer");
            Check(GetTokenInformation(token,31,buf,4096,out len)&&expected.Equals(new SecurityIdentifier(Marshal.ReadIntPtr(buf))),"package");
            Check(GetTokenInformation(token,30,buf,4096,out len)&&Marshal.ReadInt32(buf)==0,"capabilities");
        }finally{Marshal.FreeHGlobal(buf);CloseHandle(token);}
    }
    static int Main(string[] args){
        if(IntPtr.Size!=8||args.Length!=3||(args[2]!="probe"&&args[2]!="contract"))return 2;
        IntPtr nil=IntPtr.Zero,sid=nil,attr=nil,env=nil,job=nil;
        Proc pi=new Proc();
        string profile="Nexora.Test."+Guid.NewGuid().ToString("N");
        bool initialized=false;
        try {
            string folder=Path.GetFullPath(args[0]);
            string executable=Path.Combine(folder,"node.exe");
            uint delay=UInt32.Parse(args[1]);
            if(delay<200||delay>20000||!Path.GetFileName(folder).StartsWith("nexora-qa-"))return 2;
            if(!File.Exists(executable))throw new Exception("Missing test runtime");
            int hr=CreateAppContainerProfile(profile,profile,"Temporary Nexora fixture",nil,0,out sid);
            Marshal.ThrowExceptionForHR(hr);
            SecurityIdentifier id=new SecurityIdentifier(sid);
            DirectorySecurity acl=Directory.GetAccessControl(folder);
            acl.AddAccessRule(new FileSystemAccessRule(id,FileSystemRights.ReadAndExecute,
                InheritanceFlags.ObjectInherit|InheritanceFlags.ContainerInherit,PropagationFlags.None,AccessControlType.Allow));
            Directory.SetAccessControl(folder,acl);
            job=CreateJobObject(nil,nil);
            Check(job!=nil,"job");
            Limits limits=new Limits{flags=0x2000|0x100|0x08,processes=1,memory=256UL*1024*1024};
            Check(SetInformationJobObject(job,9,ref limits,144),"memory and child limit");
            Rate rate=new Rate{flags=5,rate=2500};
            Check(SetInformationJobObject(job,15,ref rate,8),"cpu");
            IntPtr size=nil;
            InitializeProcThreadAttributeList(nil,2,0,ref size);
            attr=Marshal.AllocHGlobal(size);
            Check(InitializeProcThreadAttributeList(attr,2,0,ref size),"attributes");
            initialized=true;
            Caps caps=new Caps{sid=sid};
            Check(UpdateProcThreadAttribute(attr,0,(IntPtr)0x20009,ref caps,(IntPtr)Marshal.SizeOf(typeof(Caps)),nil,nil),"capability list");
            Start start=new Start{size=Marshal.SizeOf(typeof(Start)),attributes=attr,flags=0x100};
            string win=Environment.GetEnvironmentVariable("SystemRoot");
            env=Marshal.StringToHGlobalUni("APPDATA="+folder+"\0LOCALAPPDATA="+folder+"\0SystemDrive="+Path.GetPathRoot(win).TrimEnd('\\')+"\0SystemRoot="+win+"\0TEMP="+folder+"\0TMP="+folder+"\0USERPROFILE="+folder+"\0windir="+win+"\0\0");
            string extra=args[2]=="contract"?" --permission --disallow-code-generation-from-strings":"";
            StringBuilder command=new StringBuilder("node.exe --max-old-space-size=64 --no-addons --disable-proto=throw"+extra+" --input-type=commonjs -");
            using(var input=new FileStream(Path.Combine(folder,"job.cjs"),FileMode.Open,FileAccess.Read,FileShare.Read|FileShare.Inheritable)){
                start.input=input.SafeFileHandle.DangerousGetHandle();
                IntPtr inherited=start.input;
                Check(UpdateProcThreadAttribute(attr,0,(IntPtr)0x20002,ref inherited,(IntPtr)IntPtr.Size,nil,nil),"stdin allowlist");
                Check(CreateProcessW(executable,command,nil,nil,true,0x08080404,env,folder,ref start,out pi),"launch");
            }
            Check(AssignProcessToJobObject(job,pi.process),"assign");
            Verify(pi.process,job,id);
            Console.WriteLine("verified=job,token,cpu,memory,process");
            Console.WriteLine("container="+id.Value);
            Check(ResumeThread(pi.thread)==1,"resume");
            uint wait=WaitForSingleObject(pi.process,delay);
            if(wait==258)return 124;
            Check(wait==0,"wait");
            uint code;
            Check(GetExitCodeProcess(pi.process,out code),"exit");
            Console.WriteLine("child="+code);
            return code==0?0:1;
        }catch(Exception e){Console.Error.WriteLine(e.Message);return 2;}
        finally{
            if(pi.process!=nil){
                if(WaitForSingleObject(pi.process,0)!=0)TerminateProcess(pi.process,124);
                WaitForSingleObject(pi.process,2000);
                CloseHandle(pi.thread);CloseHandle(pi.process);
            }
            if(job!=nil)CloseHandle(job);
            if(initialized)DeleteProcThreadAttributeList(attr);
            if(attr!=nil)Marshal.FreeHGlobal(attr);
            if(env!=nil)Marshal.FreeHGlobal(env);
            if(sid!=nil){
                FreeSid(sid);
                if(DeleteAppContainerProfile(profile)!=0)Environment.Exit(3);
            }
        }
    }
}
