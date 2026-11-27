import subprocess as sp, os, time, uuid, secrets, pathlib, re, argparse, shutil, hashlib, json, sys
p=pathlib.Path.cwd()
assert (p/'prisma/schema.prisma').is_file(), 'Run from repository root'
folder=p/'.local-storage'/('academy-students-'+uuid.uuid4().hex)
folder.mkdir(parents=True)
env={k:v for k,v in os.environ.items() if k.lower() in 'path systemroot comspec windir pathext userprofile appdata localappdata tmp temp programdata programfiles programfiles(x86) commonprogramfiles os systemdrive number_of_processors processor_architecture userdomain username homedrive homepath'.split()}
env.update(CI='1',NEXT_TELEMETRY_DISABLED='1',BETTER_AUTH_SECRET=secrets.token_hex(48),POSTGRES_PASSWORD=secrets.token_hex(32),LEARNING_RUNTIME_ENABLED='true',AUTH_EMAIL_DELIVERY_ENABLED='false',NODE_ENV='test')
def cli(*a):return sp.check_output(a,env=env,text=True,encoding='utf8').strip()
def run(label,args,cwd):
 with (folder/(label+'.log')).open('w',encoding='utf8') as f:r=sp.run(args,env=env,cwd=cwd,stdout=f,stderr=sp.STDOUT,timeout=1400)
 print(label,r.returncode,flush=True)
 if r.returncode:raise RuntimeError(label)
env['ACADEMY_TEST_ARTIFACTS']=str(folder)
print('Synthetic test results:',folder,flush=True)
tag=uuid.uuid4().hex;db='workmatchr_learning_'+str(os.getpid())+'_'+str(int(time.time()))
cid=cli('docker','run','--pull=never','-d','--label','wm.academy04='+tag,'-e','POSTGRES_PASSWORD','-p','127.0.0.1::5432','postgres:18')
def sql(q):return cli('docker','exec',cid,'psql','-XAtq','-v','ON_ERROR_STOP=1','-U','postgres','-d',db,'-c',q)
try:
 endpoint=cli('docker','port',cid,'5432/tcp');assert re.fullmatch(r'127\.0\.0\.1:\d+',endpoint)
 for i in range(90):
  if sp.run(['docker','exec',cid,'pg_isready','-h','127.0.0.1','-U','postgres'],capture_output=True).returncode==0:break
  time.sleep(1)
 cli('docker','exec',cid,'createdb','-U','postgres',db)
 env['DATABASE_URL']='postgresql://postgres:'+env['POSTGRES_PASSWORD']+'@'+endpoint+'/'+db
 env['LEARNING_TEST_DATABASE_URL']=env['DATABASE_URL']
 ts=['node','node_modules/tsx/dist/cli.mjs'];vit=['node','node_modules/vitest/vitest.mjs','run']
 mig=['node','node_modules/prisma/build/index.js','migrate','deploy']
 baseline=folder/'baseline';baseline.mkdir()
 for directory in sorted((p/'prisma/migrations').iterdir()):
  if directory.is_dir() and directory.name != '20261120170000_integrate_academy_promotions':shutil.copytree(directory,baseline/directory.name)
 shutil.copy(p/'prisma/migrations/migration_lock.toml',baseline/'migration_lock.toml')
 config=folder/'baseline.config.ts'
 config.write_text("import { defineConfig } from 'prisma/config'; export default defineConfig({schema:"+json.dumps(str(p/'prisma/schema.prisma'))+",migrations:{path:"+json.dumps(str(baseline))+"},datasource:{url:process.env.DATABASE_URL}})",encoding='utf8')
 run('baseline-105',mig+['--config',str(config)],p)
 assert sql('SELECT count(*) FROM _prisma_migrations WHERE finished_at IS NOT NULL')=='105'
 sql("""INSERT INTO "User"(email,status,"updatedAt") VALUES ('upgrade@example.invalid','ACTIVE',now()); INSERT INTO "LearningCourse"(code,slug,title,description,"updatedAt") VALUES ('UPGRADE','upgrade','Synthetische historie','Voor migratie 106',now())""")
 sql("""INSERT INTO "Organization"(name,"organizationType",status,"updatedAt") VALUES ('Synthetische migratieklant','PROVIDER','ACTIVE',now()); INSERT INTO "FinancialPurchase"("organizationId","createdByUserId","packageSku","packageLabel",credits,"baseAmountCents","amountExclVatCents","vatRateBps","vatAmountCents","amountInclVatCents",currency,"billingOrganizationName","billingAddressLine","billingPostalCode","billingCity","billingCountryCode","idempotencyKey","updatedAt") SELECT o.id,u.id,'CREDITS_25','Synthetische historische aankoop',25,2500,2500,2100,525,3025,'EUR','Synthetisch','Teststraat 1','1000 AA','Teststad','NL','migration-preservation',now() FROM "Organization" o CROSS JOIN "User" u WHERE o.name='Synthetische migratieklant' AND u.email='upgrade@example.invalid'""")
 old_finance=sql("""SELECT md5(string_agg(row_to_json(t)::text,'|' ORDER BY id)) FROM "FinancialPurchase" t""")
 old=sql("""SELECT md5(string_agg(row_to_json(t)::text,'|' ORDER BY id)) FROM "User" t""")
 old_courses=sql("""SELECT md5(string_agg(row_to_json(t)::text,'|' ORDER BY id)) FROM "LearningCourse" t""")
 old_migrations=sql("""SELECT md5(string_agg(migration_name||checksum,'|' ORDER BY migration_name)) FROM _prisma_migrations""")
 run('migrations',mig,p)
 assert old_finance==sql("""SELECT md5(string_agg(row_to_json(t)::text,'|' ORDER BY id)) FROM \"FinancialPurchase\" t""")
 print('Synthetic pre-upgrade financial purchase preserved byte-for-byte',flush=True)
 assert old==sql("""SELECT md5(string_agg(row_to_json(t)::text,'|' ORDER BY id)) FROM "User" t""")
 assert old_courses==sql("""SELECT md5(string_agg(row_to_json(t)::text,'|' ORDER BY id)) FROM "LearningCourse" t""")
 assert old_migrations==sql("""SELECT md5(string_agg(migration_name||checksum,'|' ORDER BY migration_name)) FROM _prisma_migrations WHERE migration_name != '20261120170000_integrate_academy_promotions'""")
 print('105 baseline checksums and synthetic pre-upgrade user/course preserved',flush=True)
 assert sql('SELECT count(*) FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL')=='106'
 runtime=secrets.token_hex(32)
 perms='CREATE ROLE academy_content_editor LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+chr(39)+runtime+chr(39)+'; REVOKE CREATE ON SCHEMA public FROM PUBLIC; GRANT USAGE ON SCHEMA public TO academy_content_editor; GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO academy_content_editor; REVOKE INSERT,UPDATE,DELETE ON _prisma_migrations FROM academy_content_editor; GRANT SELECT,USAGE ON ALL SEQUENCES IN SCHEMA public TO academy_content_editor;'
 proc=sp.run(['docker','exec','-i',cid,'psql','-Xq','-v','ON_ERROR_STOP=1','-U','postgres','-d',db],input=perms,text=True,capture_output=True);assert proc.returncode==0
 env.pop('POSTGRES_PASSWORD')
 env['DATABASE_URL']='postgresql://academy_content_editor:'+runtime+'@'+endpoint+'/'+db
 env['LEARNING_TEST_DATABASE_URL']=env['DATABASE_URL'];env['ACADEMY_RELEASE03_LOCAL_TEST']='1'
 env.update(ACADEMY_PROMOTIONS_DB_TEST='1',ACADEMY_ADMIN_READ_ENABLED='true',ACADEMY_PROMOTIONS_ADMIN_ENABLED='true',ACADEMY_PROMOTION_CHECKOUT_ENABLED='true',ACADEMY_PILOT_TAX='NL_KOR_CONFIRMED',MOLLIE_API_KEY='test_'+'0'*30,MOLLIE_REDIRECT_BASE_URL='http://127.0.0.1',MOLLIE_WEBHOOK_BASE_URL='http://127.0.0.1')
 run('promotions',vit+['--testTimeout','30000','src/lib/learning/academy-promotions.integration.test.ts'],p)

 if '--browser' in sys.argv:
  env.update(LEARNING_RUNTIME_ENABLED='false',ACADEMY_PROMOTION_CHECKOUT_ENABLED='false',ACADEMY_PLAYWRIGHT_PATH=os.environ['ACADEMY_PLAYWRIGHT_PATH'],ACADEMY_CHROMIUM_PATH=r'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe')
  run('browser',['node','scripts/acceptance/academy-students/promotions.mjs'],p)
finally:
 assert cli('docker','inspect','--format','{{index .Config.Labels "wm.academy04"}}',cid)==tag;cli('docker','rm','-fv',cid);print('cleanup verified',flush=True)
