.LBB0_3:
    imul r9d, edx
    add r9d, 7
    imul r9d, edx
    add r9d, 7
    imul r9d, edx
    add r9d, 7
    imul r9d, edx
    add r9d, 7
    add r10d, 4
    cmp r10d, r8d
    jb .LBB0_3

.LBB1_1:
    imul r11d, edx
    add r11d, 7
    imul r10d, edx
    add r10d, 7
    imul r9d, edx
    add r9d, 7
    imul eax, edx
    add eax, 7
    add r8d, -1
    jne .LBB1_1
