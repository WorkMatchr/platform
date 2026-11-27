import os, pathlib, secrets, subprocess as sp, time, uuid, re
root=pathlib.Path.cwd()
tag=uuid.uuid4().hex
folder=root/'.local-storage'/('company-profile-'+tag);folder.mkdir(parents=True)
env={k:v for k,v in os.environ.items() if k.lower() in 'path systemroot comspec windir pathext userprofile appdata localappdata tmp temp programdata programfiles programfiles(x86) commonprogramfiles os systemdrive'.split()}
env.update(POSTGRES_PASSWORD=secrets.token_hex(32),CI='1',NEXT_TELEMETRY_DISABLED='1',NODE_ENV='test',LEARNING_RUNTIME_ENABLED='false',AUTH_EMAIL_DELIVERY_ENABLED='false')
def call(*args):return sp.check_output(args,env=env,text=True,encoding='utf8').strip()
def run(label,args):
 with (folder/(label+'.log')).open('w',encoding='utf8') as log:r=sp.run(args,env=env,stdout=log,stderr=sp.STDOUT,timeout=900)
 print(label,'PASS' if r.returncode==0 else 'FAIL',flush=True)
 if r.returncode:raise RuntimeError(label)
cid=call('docker','run','--pull=never','-d','--label','wm.profile='+tag,'-e','POSTGRES_PASSWORD','-p','127.0.0.1::5432','postgres:18')
try:
 endpoint=call('docker','port',cid,'5432/tcp');assert re.fullmatch(r'127\.0\.0\.1:\d+',endpoint)
 for i in range(60):
  if sp.run(['docker','exec',cid,'pg_isready','-U','postgres'],capture_output=True).returncode==0:break
  time.sleep(1)
 db='workmatchr_b4_'+tag[:12];call('docker','exec',cid,'createdb','-U','postgres',db)
 env['DATABASE_URL']='postgresql://postgres:'+env['POSTGRES_PASSWORD']+'@'+endpoint+'/'+db
 run('migrations',['node','node_modules/prisma/build/index.js','migrate','deploy'])
 env['NODE_OPTIONS']='--conditions=react-server'
 run('database',['node','--import','tsx','scripts/test-company-profile-database.ts'])
finally:
 assert call('docker','inspect','--format','{{index .Config.Labels "wm.profile"}}',cid)==tag
 call('docker','rm','-fv',cid);print('cleanup PASS',flush=True)
 print('Evidence:',str(folder),flush=True)
