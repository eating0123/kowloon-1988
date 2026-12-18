// Preserve the H.264 track byte-for-byte, encode the original score as AAC.
#import <AVFoundation/AVFoundation.h>
#import <Foundation/Foundation.h>
#include <cstdio>
NSURL* fileURL(const char* s){return [NSURL fileURLWithPath:[NSString stringWithUTF8String:s]];}
void check(bool ok, NSError* err, const char* action){
    if(!ok){fprintf(stderr,"%s failed: %s\n",action,err?err.description.UTF8String:"missing input or unsupported format");exit(1);}
}
int main(int argc,char** argv){@autoreleasepool{
    if(argc!=4){fprintf(stderr,"usage: mux VIDEO.mp4 AUDIO.wav OUTPUT.mp4\n");return 1;}
    NSError *err=nil;
    NSURL* target=fileURL(argv[3]);
    if([[NSFileManager defaultManager]fileExistsAtPath:target.path]){fprintf(stderr,"Output already exists. Choose another filename.\n");return 1;}
    AVAssetWriter* writer=[[AVAssetWriter alloc]initWithURL:target fileType:AVFileTypeMPEG4 error:&err];check(writer!=nil,err,"MP4 writer");
    writer.shouldOptimizeForNetworkUse=YES;
    NSMutableArray<AVAssetReader*> *readers=[NSMutableArray array];
    NSMutableArray<AVAssetReaderTrackOutput*> *sources=[NSMutableArray array];
    NSMutableArray<AVAssetWriterInput*> *sinks=[NSMutableArray array];
    for(int i=0;i<2;i++){
        AVURLAsset* asset=[AVURLAsset URLAssetWithURL:fileURL(argv[i+1]) options:@{AVURLAssetPreferPreciseDurationAndTimingKey:@YES}];
        AVMediaType type=i?AVMediaTypeAudio:AVMediaTypeVideo;
        AVAssetTrack* track=[asset tracksWithMediaType:type].firstObject;check(track!=nil,nil,"open track");
        AVAssetReader* reader=[[AVAssetReader alloc]initWithAsset:asset error:&err];check(reader!=nil,err,"reader");
        NSDictionary* pcm=@{AVFormatIDKey:@(kAudioFormatLinearPCM),AVLinearPCMBitDepthKey:@16,AVLinearPCMIsFloatKey:@NO,AVLinearPCMIsBigEndianKey:@NO,AVLinearPCMIsNonInterleaved:@NO};
        AVAssetReaderTrackOutput* input=[[AVAssetReaderTrackOutput alloc]initWithTrack:track outputSettings:i?pcm:nil];
        [reader addOutput:input];
        NSDictionary* aac=@{AVFormatIDKey:@(kAudioFormatMPEG4AAC),AVSampleRateKey:@48000,AVNumberOfChannelsKey:@2,AVEncoderBitRateKey:@192000};
        CMFormatDescriptionRef fmt=(__bridge CMFormatDescriptionRef)track.formatDescriptions.firstObject;
        AVAssetWriterInput* output=[AVAssetWriterInput assetWriterInputWithMediaType:type outputSettings:i?aac:nil sourceFormatHint:fmt];
        [writer addInput:output];[readers addObject:reader];[sources addObject:input];[sinks addObject:output];
    }
    check([writer startWriting],writer.error,"start mux");[writer startSessionAtSourceTime:kCMTimeZero];
    dispatch_group_t group=dispatch_group_create();
    for(int i=0;i<2;i++){
        AVAssetReader *reader=readers[i];AVAssetReaderTrackOutput* src=sources[i];AVAssetWriterInput* dest=sinks[i];
        check([reader startReading],reader.error,"start reader");
        dispatch_group_enter(group);
        [dest requestMediaDataWhenReadyOnQueue:dispatch_queue_create("media.queue",DISPATCH_QUEUE_SERIAL) usingBlock:^{
            while(dest.readyForMoreMediaData){@autoreleasepool{
                CMSampleBufferRef buf=[src copyNextSampleBuffer];
                if(!buf){check(reader.status==AVAssetReaderStatusCompleted,reader.error,"read samples");
                    [dest markAsFinished];dispatch_group_leave(group);return;}
                check([dest appendSampleBuffer:buf],writer.error,"write samples");
                CFRelease(buf);
            }}
        }];
    }
    check(dispatch_group_wait(group,dispatch_time(DISPATCH_TIME_NOW,60*NSEC_PER_SEC))==0,writer.error,"encode");
    [writer endSessionAtSourceTime:[AVURLAsset URLAssetWithURL:fileURL(argv[1]) options:nil].duration];
    dispatch_semaphore_t done=dispatch_semaphore_create(0);
    [writer finishWritingWithCompletionHandler:^{dispatch_semaphore_signal(done);}];
    dispatch_semaphore_wait(done,DISPATCH_TIME_FOREVER);check(writer.status==AVAssetWriterStatusCompleted,writer.error,"mux");
}}
