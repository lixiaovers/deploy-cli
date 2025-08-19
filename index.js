const process = require("process")
const { glob } = require('glob')
const { program } = require("commander");
const { select, Separator } = require('@inquirer/prompts')
const { NodeSSH } = require('node-ssh')
const ssh = new NodeSSH()
const path = require("path")
const chalk = require("chalk");
const fs = require('fs');
const archiver = require('archiver');

// chalk 输出函数
const log = {
    success: (str, color = "green") => {
        console.log(chalk[color](str));
    },
    error: (str, color = "red") => {
        console.log(chalk[color](str));
    },
    info: (str, color = "white") => {
        console.log(chalk[color](str));
    },
    warn: (str, color = "yellow") => {
        console.log(chalk[color](str));
    }
}


const dirArr = glob.sync(`${process.cwd()}/config.js`)

// 检查配置文件
const checkConf = (flag = true) => {
    if (!dirArr.length) {
        log.error(`${process.cwd()} 中没有 config.js`);
        return;
    }
    const target = [
        "remoteDir",
        "host",
        "port",
        "username",
        "password",
        "localDir",
    ];
    if (config.length === 0) {
        log.error("配置文件中缺少参数 options");
        return;
    }
    for (let item in config) {
        if (item === 'seperator') continue
        const arr = Object.keys(config[item]);
        target.forEach((e) => {
            if (arr.indexOf(e) == -1) {
                log.error(`${item} 中缺少参数 ${e}`);
                flag = false;
            }
        });
    }
    return flag;
};


const getConf = (types = [], config = []) => {
    if (dirArr.length) {
        const src = dirArr[0];
        // log.info(dirArr)
        const { option } = require(path.resolve(src));
        // const { option } = require('./config.js');
        if (option) {
            config = option;
            types = Object.keys(option);
        }
    }

    return { types, config }
}

const { types, config } = getConf()

// 定义当前版本，通过 command 设置 -v 和 --version 参数输出版本号
const package = require("./package.json");
program.option("-v, --version").action(() => {
    console.log(`v${package.version}`);
});

program
    .command("deploy")
    .description("发布项目")
    .action(() => {
        if (!checkConf()) return;
        (async () => {
            const devType = await select({
                message: 'Select a package manager',
                choices: types.map(key => {
                    if (key === 'seperator') {
                        return new Separator()
                    } else {
                        return {
                            name: config[key].name,
                            value: key,
                            description: config[key].description,
                            disabled: config[key].disabled
                        }
                    }

                })
            });

            // console.log('-----配置信息', devType)


            // 获取选中的配置信息
            const selectConfig = config[devType];

            const privateKey = fs.readFileSync(selectConfig.privateKey, 'utf8');

            // log.info(privateKey)

            // 创建文件输出流
            const output = fs.createWriteStream(__dirname + '/dist.zip');
            // 设置压缩类型和级别
            const archive = archiver('zip', {
                zlib: { level: 9 } // Sets the compression level.
            });

            output.on('close', async function () {
                log.success('✅ 文件压缩成功')

                // ssh 连接并上传文件
                await ssh
                    .connect({
                        host: selectConfig.host,
                        username: selectConfig.username,
                        port: selectConfig.port,
                        // password: selectConfig.password,
                        privateKey: privateKey,
                        passphrase: ''
                        // tryKeyboard: true,
                    })
                log.success('✅ 远程服务器连接成功')
                log.info('- 开始上传文件夹...');

                // 上传文件
                // 使用putFile方法上传zip文件，而不是putDirectory
                const localFilePath = path.resolve(__dirname + '/dist.zip');
                const remoteFilePath = path.join(selectConfig.remoteDir, 'dist.zip');

                // ssh.putDirectory(path.resolve(selectConfig.localDir), selectConfig.remoteDir, {
                //    // 文件上传回调
                //     tick: (localPath, remotePath, error) => {
                //         if (error) {
                //             log.error('❌文件上传失败：' + error);

                //         } else {
                //             log.success(' - 文件上传成功：' + localPath);
                //         }
                //     },
                // }).then(() => {
                ssh.putFile(localFilePath, remoteFilePath, null, {
                    step: (total_transferred, chunk, total) => {
                        // 计算上传进度百分比
                        const progress = Math.floor((total_transferred / total) * 100);
                        // 清除当前行并显示进度
                        process.stdout.write(`\r上传进度: ${progress}% | ${total_transferred}/${total} bytes`);
                    }
                }).then(() => {
                    // 上传成功
                    log.success('✅ 文件上传完成');


                    // 删除本地zip文件
                    // fs.unlink(localFilePath, (err) => {
                    //     if (err) {
                    //         log.error('❌删除本地zip文件失败：' + err);
                    //         return;
                    //     }
                    //     log.success('✅ 本地文件清理完成');
                    // });

                    // 删除目标文件夹下的文件，但保留特定文件夹

                    ssh.execCommand(`powershell -Command "Get-ChildItem -Path '${selectConfig.remoteDir}' | Where-Object { $_.Name -ne '备份【别删】' -and $_.Name -ne 'videoTemp' -and $_.Name -ne 'dist.zip' } | Remove-Item -Recurse -Force"`).then(function (result) {
                        if (result.stderr) {
                            log.error('❌清理目标文件夹失败：' + result.stderr);
                            return;
                        }
                        log.success('✅ 目标文件夹清理完成')
                        log.info('- 开始远程解压...')

                        // 远程执行解压命令
                        ssh.execCommand('powershell Expand-Archive -Path ' + remoteFilePath + ' -DestinationPath ' + selectConfig.remoteDir + ' -Force').then(function (result) {
                            if (result.stderr) {
                                log.error('❌解压失败：' + result.stderr);
                                return;
                            }
                            log.success('✅ 解压完成');

                            // 删除远程zip文件
                            // ssh.execCommand('del ' + remoteFilePath).then(function (result) {
                            //     if (result.stderr) {
                            //         log.error('❌删除zip文件失败：' + result.stderr);
                            //         return;
                            //     }
                            //     log.success('✅ 清理完成');

                            //     // 关闭SSH连接
                            //     ssh.dispose();
                            // });

                            // 获取当前时间戳
                            const timestamp = new Date().toLocaleString('zh-CN', {
                                year: 'numeric',
                                month: '2-digit',
                                day: '2-digit',
                                hour: '2-digit',
                                minute: '2-digit',
                                second: '2-digit'
                                // 将日期时间字符串中的斜杠(/)和冒号(:)替换为空字符串
                            }).replace(/[\/:]/g, '');
                            // 将日期时间字符串中的斜杠(/)、空格(\s)和冒号(:)替换为空字符串
                            // }).replace(/[\/\s:]/g, '');

                            log.info('- 开始备份:', timestamp + '.zip');


                            // 构建新的文件名和路径
                            const backupDir = path.join(selectConfig.remoteDir, '备份【别删】');
                            const newFileName = `dist_${timestamp}.zip`;
                            const newFilePath = path.join(backupDir, newFileName);

                            // 创建备份文件夹并移动文件
                            ssh.execCommand(`mkdir "${backupDir}" 2>nul & move "${remoteFilePath}" "${newFilePath}"`).then(function (result) {
                                if (result.stderr) {
                                    log.error('❌备份失败：' + result.stderr);
                                    return;
                                }
                                log.success('✅ 备份完成，文件已移动到：' + newFilePath);

                                // 关闭SSH连接
                                ssh.dispose();

                                process.exit(1);
                            });
                        });
                    }, function (error) {
                        log.error('❌清理目标文件夹失败：' + error);
                    });



                }, (error) => {
                    log.error('❌文件上传失败：' + error);
                });

            });


            // 通过管道方法将输出流存档到文件
            archive.pipe(output);


            console.log('压缩前的目录结构：', selectConfig.localDir);


            // 添加压缩进度监听
            archive.on('progress', (progress) => {
                // const percentage = Math.round((progress.entries.processed / progress.entries.total) * 100)
                // process.stdout.write(`\r压缩进度: ${percentage}% | ${progress.entries.processed}/${progress.entries.total} 个文件`)
                process.stdout.write(`\r正在压缩第: ${progress.entries.processed} 个文件`)
            })

            // 添加需要排除的文件和目录
            archive.glob('**', { // （*/**）匹配的是子目录，不包含根目录下的文件
                // cwd (current working directory) 指定要压缩的文件夹路径，这里使用配置文件中指定的本地目录
                cwd: selectConfig.localDir,
                ignore: [
                    // // 排除node_modules目录
                    // '**/node_modules/**',
                    // // 排除.git目录
                    // '**/.git/**',
                    // // 排除所有的.map文件
                    // '**/*.map',
                    // // 排除所有的日志文件
                    // '**/*.log',
                    // // 排除临时文件
                    // '**/temp/**',
                    // '**/tmp/**',
                    // // 排除测试文件和目录
                    // '**/test/**',
                    // '**/tests/**',
                    // // 排除开发配置文件
                    // '**/.env*',
                    // '**/config.dev.js'

                    // 排除videoTemp文件夹
                    // 使用更严格的匹配模式来排除videoTemp文件夹
                    '**/videoTemp/**',
                    'videoTemp/**',
                    'videoTemp',
                    'videoTemp/',
                    './videoTemp/**',
                ]
            });


            // 从subdir子目录追加内容并重命名（）
            // archive.directory(selectConfig.localDir, false);

            // 完成打包归档
            archive.finalize();

        })();
    });

// 注册 -h
program.on("--help", () => {
    // log.info('还没有定义提示信息')
});

// 解析用户执行命令传入参数
program.parse(process.argv);