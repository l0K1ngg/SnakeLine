if(process.env.RENDER)require('node:child_process').execFileSync('npm',['install','--prefix','browser','--ignore-scripts','--no-audit','--no-fund'],{stdio:'inherit'})
