import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import worker from '../src/index.rebuild.js';
import {serveProductionWorkspace} from '../src/main-core-routing.mjs';
import {advisoryTeam} from '../src/advisory-team.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const email='owner@example.invalid';
const env={TRINITY_UNIFIED_CORE:'true',ACCESS_AUDIENCE:'fixture-aud',ACCESS_OWNER_EMAIL:email};
const ctx={access:{aud:'fixture-aud',getIdentity:async()=>({email})}};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
try {
  for (const width of [320,390,1280]) {
    const page=await browser.newPage({viewport:{width,height:900}});
    const errors=[],posts=[];
    page.on('pageerror', e=>errors.push(String(e)));
    await page.route('https://auru.space/**',async route=>{
      const req=route.request();
      const request=new Request(req.url(),{
        method:req.method(),headers:req.headers(),
        ...(req.method()==='POST'?{body:req.postDataBuffer()}:{}),
      });
      if(req.method()==='POST') posts.push(JSON.parse(req.postData()));
      const response=await serveProductionWorkspace(request,env,ctx,worker,advisoryTeam);
      await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())});
    });
    await page.goto('https://auru.space/workspace');
    await page.getByRole('tab',{name:'Chat',exact:true}).click();
    const composer=page.locator('#message');
    const choices=page.locator('.command-choice');
    const panel=page.locator('#command-suggestions');
    assert.equal(await panel.isVisible(),false);
    await page.getByRole('button',{name:'Commands',exact:true}).click();
    assert.equal(await panel.isVisible(),true);
    assert.equal(await choices.count(),15);
    assert.equal(await composer.inputValue(),'/');
    assert.equal(await page.getByRole('button',{name:'Commands',exact:true}).getAttribute('aria-expanded'),'true');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await composer.fill('/ca');
    assert.equal(await choices.count(),1);
    await composer.press('ArrowDown');
    assert.match(await page.evaluate(()=>document.activeElement.textContent),/\/cas/);
    await page.keyboard.press('Enter');
    assert.equal(await composer.inputValue(),'/cas');
    assert.equal(await panel.isVisible(),false);
    assert.equal(posts.length,0,'keyboard selection must never auto-send');
    await page.getByRole('button',{name:'Send →',exact:true}).click();
    await page.waitForFunction(()=>document.querySelector('#result').textContent.includes('hodín servera'));
    assert.equal(posts.length,1);
    assert.equal(posts[0].message,'/cas');
    await page.getByRole('button',{name:'Advisory roles',exact:true}).click();
    assert.equal(await choices.count(),16);
    await composer.fill('@and');
    assert.equal(await choices.count(),1);
    await choices.first().click();
    assert.equal(await composer.inputValue(),'/agent anderson ');
    assert.equal(posts.length,1,'touch/mouse selection must never auto-send');
    assert.equal(await panel.isVisible(),false);
    await composer.fill('@ni');
    assert.equal(await choices.count(),1);
    await choices.first().click();
    assert.equal(await composer.inputValue(),'/agent niobe ');
    assert.equal(posts.length,1);
    await composer.fill('@qa');
    await composer.press('ArrowDown');
    await page.keyboard.press('Escape');
    assert.equal(await panel.isVisible(),false);
    assert.ok(await composer.evaluate(node=>document.activeElement===node));
    await composer.fill('Draft with email user@example.invalid and https://auru.dev');
    assert.equal(await panel.isVisible(),false);
    await page.getByRole('button',{name:'Commands',exact:true}).click();
    assert.match(await composer.inputValue(),/^Draft with email/);
    await composer.fill('/unknown');
    assert.equal(await choices.count(),0);
    assert.equal(await panel.isVisible(),true);
    await page.getByRole('button',{name:'Clear context',exact:true}).click();
    assert.equal(await panel.isVisible(),false);
    assert.equal(await composer.inputValue(),'');
    await composer.fill('/');
    await page.screenshot({path:process.env.COMMAND_PICKER_SCREENSHOT_DIR ? process.env.COMMAND_PICKER_SCREENSHOT_DIR+'/command-picker-'+width+'.png':undefined});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    assert.deepEqual(errors,[]);
    console.log(width+'px: 15 owner command options, 16 advisory roles, prefix filtering, keyboard and pointer insertion without POST, one actual server clock POST, ordinary draft preserved, Escape/clear, no overflow or JS errors; simulated Access only');
    await page.close();
  }
} finally { await browser.close(); }
