import type { CatId } from './Cats';

export type SolutionPiece = readonly [cat: CatId, x: number, y: number, rot: number];

export interface LevelSpec {
    rows: string[];
    pieces: SolutionPiece[];
    caption: string;
}

export const CHAPTER_NAME = 'Hiên Nhà';

export const LEVELS: LevelSpec[] = [
    { rows: ['#.', '#.', '##'], pieces: [['muop', 0, 0, 0]], caption: 'Mướp. Lớp trưởng. Nằm đâu ra đấy.' },
    { rows: ['##.', '###', '##.'], pieces: [['muop', 0, 0, 0], ['mun', 1, 0, 0]], caption: 'Mun không thích bị xoay. Nhưng xoay thì vừa.' },
    { rows: ['####', '####', '###.'], pieces: [['mo', 0, 0, 0], ['mun', 2, 0, 2], ['muop', 0, 1, 3]], caption: 'Mỡ nằm một mình hết nửa chiếu. Không đứa nào dám nói gì.' },
    { rows: ['####', '####', '####', '###.'], pieces: [['dua', 0, 0, 1], ['muop', 0, 2, 3], ['mun', 2, 1, 2], ['mo', 0, 1, 0]], caption: 'Đũa chỉ biết nằm thẳng. Bà dạy mãi không cong được.' },
    { rows: ['####', '####', '####', '####'], pieces: [['ut', 0, 0, 0], ['muop', 1, 0, 1], ['mo', 2, 1, 0], ['mun', 0, 1, 0], ['dua', 0, 3, 1]], caption: 'Út đến muộn. Lúc nào cũng đến muộn. Cả lớp để dành cho nó một ô.' },
    { rows: ['.###.', '#####', '#####', '.###.'], pieces: [['hoa', 1, 0, 0], ['mun', 3, 1, 2], ['mo', 0, 1, 0], ['muop', 1, 2, 3], ['ut', 2, 2, 0]], caption: 'Hoa dang tay đón gió. Thực ra là giành chỗ.' },
    { rows: ['####', '####', '####', '####', '####'], pieces: [['nho', 0, 0, 0], ['hoa', 1, 0, 0], ['mun', 2, 1, 3], ['ut', 1, 3, 0], ['mo', 2, 3, 0], ['muop', 0, 2, 0]], caption: 'Nhọ rúc bếp từ sáng. Hỏi thì chối. Mặt thì thế kia.' },
    { rows: ['.####.', '######', '######', '..##..', '..##..'], pieces: [['dua', 0, 2, 1], ['mo', 2, 3, 0], ['hoa', 0, 0, 2], ['mun', 2, 0, 2], ['ut', 4, 2, 0], ['nho', 4, 0, 0]], caption: 'Trời nóng. Bà quạt cho cả lớp. Chẳng đứa nào quạt lại cho bà.' },
    { rows: ['...#...', '..###..', '.#####.', '#######'], pieces: [['mo', 2, 2, 0], ['nho', 3, 0, 0], ['hoa', 4, 2, 2], ['ut', 2, 1, 0], ['mun', 0, 2, 3]], caption: 'Tìm cái nón cả buổi. Nhấc lên thấy năm con mèo.' },
    { rows: ['..#..', '.###.', '#####', '#####', '#####'], pieces: [['mo', 0, 2, 0], ['muop', 0, 3, 3], ['hoa', 1, 0, 1], ['nho', 3, 1, 0], ['mun', 3, 3, 0]], caption: 'Nhà một gian hai chái, một bà, năm mèo. Rộng rãi.' },
    { rows: ['.###.#', '######', '######', '.###.#'], pieces: [['hoa', 4, 0, 1], ['ut', 5, 3, 0], ['muop', 3, 0, 0], ['nho', 0, 1, 0], ['mo', 1, 0, 0], ['mun', 2, 2, 0]], caption: 'Hôm ấy bà kho cá. Cả lớp tự giác xếp hàng.' },
    { rows: ['#####', '#####', '#####', '#####', '#####'], pieces: [['cu', 0, 2, 1], ['dua', 0, 4, 1], ['mun', 1, 0, 2], ['mo', 3, 0, 0], ['muop', 3, 2, 2], ['hoa', 1, 2, 2], ['nho', 0, 0, 0]], caption: 'Ảnh lớp tháng Năm. Cụ đang ngủ, đừng ai gọi Cụ dậy.' },
];
