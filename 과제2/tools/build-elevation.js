// NOAA ETOPO 2022 (60초 간격, 지표면 고도) -> ../elevation.js 변환
// 프로그램 실행에는 필요 없고, 고도 자료를 다시 만들 때만 사용
//
// 1) 위/경도 4칸마다 1개씩 받기 (5400 x 2700, 약 58MB)
// curl -g -o z.dods "https://www.ngdc.noaa.gov/thredds/dodsC/global/ETOPO2022/60s/60s_surface_elev_netcdf/ETOPO_2022_v1_60s_N90W180_surface.nc.dods?z.z[2:4:10799][2:4:21599]"
// 2) 변환
// node build-elevation.js z.dods

var fs = require("fs");
var path = require("path");

var SRC_WIDTH = 5400;
var SRC_HEIGHT = 2700;
var BLOCK = 5;
var WIDTH = SRC_WIDTH / BLOCK;
var HEIGHT = SRC_HEIGHT / BLOCK;

var file = fs.readFileSync(process.argv[2]);
var marker = "\nData:\n";
// 머리말 뒤에 길이 2개(8바이트), 이어서 big-endian float32
var start = file.indexOf(marker) + marker.length + 8;
if (file.length - start !== SRC_WIDTH * SRC_HEIGHT * 4) {
    throw new Error("입력 파일의 크기가 예상과 다릅니다.");
}

var out = Buffer.alloc(WIDTH * HEIGHT * 2);
for (var row = 0; row < HEIGHT; ++row) {
    for (var col = 0; col < WIDTH; ++col) {
        var landSum = 0, landCount = 0, seaSum = 0;

        for (var j = 0; j < BLOCK; ++j) {
            for (var i = 0; i < BLOCK; ++i) {
                var index = (row * BLOCK + j) * SRC_WIDTH + col * BLOCK + i;
                var h = file.readFloatBE(start + index * 4);
                if (!(h > -12000 && h < 9000)) {
                    throw new Error("잘못된 고도 값: " + h);
                }
                if (h > 0) {
                    landSum += h;
                    ++landCount;
                } else {
                    seaSum += h;
                }
            }
        }

        // 단순 평균은 일부 큰 값 때문에 육지/바다가 바뀔 수 있어, 많은 쪽끼리만 평균
        var seaCount = BLOCK * BLOCK - landCount;
        var value = landCount > seaCount
            ? Math.max(1, Math.round(landSum / landCount))
            : Math.min(-1, Math.round(seaSum / seaCount));
        out.writeInt16LE(value, (row * WIDTH + col) * 2);
    }
}

fs.writeFileSync(path.join(__dirname, "..", "elevation.js"),
    "// 출처: NOAA National Centers for Environmental Information (2022),\n" +
    "// ETOPO 2022 15 Arc-Second Global Relief Model. https://doi.org/10.25921/fd45-gt74\n" +
    "// 60초 지표면 자료를 tools/build-elevation.js로 축소 (남->북, 서->동, int16 LE, m)\n" +
    "var ELEVATION = {\n" +
    "    width: " + WIDTH + ",\n" +
    "    height: " + HEIGHT + ",\n" +
    "    data: \"" + out.toString("base64") + "\"\n" +
    "};\n");
